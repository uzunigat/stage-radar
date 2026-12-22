"""Refresh feeds, preserve the last successful response and assemble search results."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from contextlib import closing
from pathlib import Path
import datetime, json, re, sqlite3
from . import providers, web_jobs
from .providers import ACTIVE, eligible, scan
from .discovery import OPTIONAL, deduplicate
from .employers import NAMES, specialist, discover, key
from .ratings import employer_rating
from .taxonomy import classify, start_date, remuneration

DATABASE = Path(__file__).resolve().parents[1] / 'radar.db'


def refresh_sources(db, sources, companies, progress):
    successful = False
    # Seed previously cached offers once when broadening the duration filter.
    db.execute('create table if not exists migrations(name text primary key)')
    migrating=not db.execute("select 1 from migrations where name='unknown-duration'").fetchone()
    if migrating:
        db.execute("insert into migrations values('unknown-duration')")
    for (rows,) in db.execute('select jobs from feeds') if migrating else ():
        db.executemany('insert or ignore into matched values (?,0)',[(j['url'],) for j in json.loads(rows) if eligible(j)])

    with ThreadPoolExecutor(7) as pool:
        for future in as_completed([pool.submit(scan,name) for name in sorted(sources,key=lambda n:not (specialist(n) or specialist(companies.get(n,"")) or n in ACTIVE))]):
            name,rows,error = future.result()
            if name=='JobShift' and not error:
                old=db.execute('select jobs from feeds where name=?',(name,)).fetchone()
                previous={j['url']:j.get('body') for j in json.loads(old[0])} if old else {}
                for row in rows:
                    if not row.get('body') and previous.get(row['url']):
                        row['body']=previous[row['url']]
            if progress:
                progress(dict(name=name,count=sum(eligible(j) for j in rows),error=error))
            db.execute("insert or ignore into feeds values(?, '[]', null, null)",(name,))
            if not error:
                successful=True
                db.execute("update feeds set jobs=?,updated=datetime('now') where name=?",(json.dumps(rows),name))
            db.execute('update feeds set error=? where name=?',(error,name))
    return successful


def data(refresh=False,path=DATABASE,progress=None):
    sources = providers.sources
    with closing(sqlite3.connect(path)) as db, db:
        db.execute('create table if not exists feeds(name primary key, jobs, updated, error)')
        db.execute('create table if not exists matched(url text primary key, fresh integer)')
        db.execute('create table if not exists discovered(board text primary key, kind text, company text)')
        dynamic=list(db.execute('select board,kind,company from discovered'))
        for board,kind,company in dynamic:
            sources.setdefault(board,kind)
        companies={board:company for board,kind,company in dynamic}
        successful=False
        if refresh:
            successful = refresh_sources(db, sources, companies, progress)
        jobs={}
        found={}
        known={name.lower() for name in sources}
        status={}
        diagnostics={}
        for name,rows,date,error in db.execute('select * from feeds'):
            if name not in sources:
                continue
            status[name]=[date,error,0]
            parsed=json.loads(rows)
            diagnostics[name]=dict(candidates=len(parsed),missing=sum(not j.get('body') for j in parsed))
            if name in ACTIVE:
                for board,kind,company in discover(parsed):
                    if board.lower() not in known and len(dynamic)<100:
                        db.execute('insert or ignore into discovered values(?,?,?)',(board,kind,company))
                        dynamic.append((board,kind,company))
                        known.add(board.lower())
            for j in parsed:
                if name in web_jobs.TRACKED:
                    if error and (datetime.date.today()-datetime.date.fromisoformat(j['checked'])).days>=30:
                        continue
                    j['checkFailed']=bool(error)
                if name in ACTIVE:
                    found.setdefault(j['company'],set()).add(name)
                else:
                    j['company']=companies.get(name,NAMES.get(name,j['company']))
                j['cyberEmployer']=specialist(j['company']) or specialist(name)
                labels=classify(j['title'])
                if labels and 'Cybersécurité' not in labels and re.search(
                    r'intégration des exigences de cybersécurité|analyse des alertes soc|réalisation de tests d.intrusion',
                    j.get('body') or '',re.I):
                    labels['Cybersécurité']=['Mission cyber dans un poste informatique']
                if labels and eligible(j):
                    j.update(labels=labels,cat=next(iter(labels)))
                    status[name][2]+=1
                    j['rating']=employer_rating(name)
                    j['pay']=remuneration(j['title']+'\n'+(j.get('body') or ''))
                    j['start']=j.get('start') or start_date(j['title']) or start_date(j.get('body') or '')
                    if not j.get('market') or j['url'] not in jobs:
                        jobs[j['url']]=j
        jobs={j['url']:j for j in deduplicate(list(jobs.values()))}
        if successful:
            db.execute('update matched set fresh=0 where fresh=1')
            db.executemany('insert or ignore into matched values (?,1)',[(url,) for url in jobs])
        fresh={url for (url,) in db.execute('select url from matched where fresh=1')}
        for url,item in jobs.items():
            item['fresh']=url in fresh
        directory=[dict(name=companies.get(n,NAMES.get(n,n)),board=n,kind=kind,
                        cyber=specialist(n) or specialist(companies.get(n,'')))
                   for n,kind in sources.items() if n not in ACTIVE]
        direct={key(e['name']) for e in directory}
        extra=[dict(name=n,kind=', '.join(sorted(kinds)),cyber=specialist(n))
               for n,kinds in found.items() if key(n) not in direct]
        return dict(employers=directory+extra,jobs=sorted(jobs.values(),key=lambda j:j['date'],reverse=True),status=status,diagnostics=diagnostics,sources=sources,disabled=[n for n in OPTIONAL if n not in sources])
