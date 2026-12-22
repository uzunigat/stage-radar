from contextlib import closing
import json, re, sqlite3, unicodedata, html, datetime
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from discovery import ACTIVE, OPTIONAL, market, deduplicate
from employers import EXTRA, NAMES, specialist, discover, key
from leads import with_leads
import web_jobs
ACTIVE=[*ACTIVE,*web_jobs.SEARCHES,*web_jobs.TRACKED]
from ratings import employer_rating
from taxonomy import classify, unspecified, criteria, start_date, remuneration
from urllib.request import urlopen
from http.server import BaseHTTPRequestHandler, HTTPServer

boards = {
    'Ashby': ['doctolib','backmarket','alan','frontcareers','arago','mistral.ai','pennylane','maki','noialabs'],
    'Lever': ['scaleway','bigblue','qonto','contentsquare','theodo','winamax','palantir','malt','foresea-technologies'],
    'SmartRecruiters': ['Wavestone1','SopraSteria1','Devoteam','Sia','Rydge','OCTOTechnology'],
    'Greenhouse': ['dataiku','mirakl','shifttechnology','dashlane','artefactjobs',
                   'deliveroo','valtech','aircallioinc','anaplan']
}
for kind,ids in EXTRA.items():
    boards[kind].extend(ids)
sources = {name:kind for kind,names in boards.items() for name in names}
sources=dict(sorted(sources.items(),key=lambda pair:not specialist(pair[0])))
sources.update({name:'Multi-employeurs' for name in ACTIVE})
def get(url):
    if isinstance(url,str):
        from urllib.request import Request
        url=Request(url,headers={'User-Agent':'StageRadar/1.0 (personal internship search)','Accept':'application/json'})
    with urlopen(url, timeout=9) as res:
        return {} if res.status==204 else json.load(res)

def clean(s):
    return html.unescape(re.sub('<[^>]*>', '', re.sub(r'</?(?:p|br|li|div)\b[^>]*>', '\n', s or '', flags=re.I))).strip()

def fold(s):
    return unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode()

idf = r'paris|ile.de.france|defense|puteaux|boulogne|courbevoie|nanterre|issy|levallois|montreuil|saint.denis|saclay|palaiseau|massy|suresnes|velizy|versailles|neuilly|meudon|clichy|saint.ouen|ivry|guyancourt|vincennes|rueil|fontenay.sous.bois'
fr = idf + r'|\bfr\b|france|lyon|toulouse|nantes|bordeaux|nice\b|lille|grenoble|rennes|marseille|montpellier|strasbourg|sophia.antipolis|aix.en.provence|rouen|brest|clermont.ferrand|tours\b|angers|biot|valbonne'
def job(name,title,city,url,date,body='',contract='',country=''):
    t = fold(title)
    if not re.search(r'\b(stage|stagiaire|intern|internship|pfe)\b',fold(title+' '+contract)) or re.search(r'\b(cdi|cdd|alternance|apprentissage|apprenticeship)\b',t):
        return
    if country and fold(country) not in ('fr','france','fra'):
        return
    if not country and not re.search(fr,fold(city)):
        return
    labels = classify(title)
    if not labels:
        return
    cat = next(iter(labels))
    if not url.startswith('https://'):
        return
    if isinstance(date,(float,int)):
        date=datetime.datetime.fromtimestamp(date/1000).isoformat()
    return dict(company=name.rstrip('1'),title=title,city=city,url=url,date=(date or '')[:10],
                body=body,cat=cat,idf=bool(re.search(idf,fold(city))),source=sources[name])

def fetch(name):
    kind=sources[name]
    if name in web_jobs.TRACKED:
        yield from web_jobs.check(web_jobs.TRACKED[name],clean)
    elif name in web_jobs.SEARCHES:
        yield from web_jobs.search(name,job,clean)
    elif kind=='Multi-employeurs':
        yield from market(name,get,job,clean)
    elif kind=='Greenhouse':
        base=f'https://boards-api.greenhouse.io/v1/boards/{name}/jobs'
        for j in get(base+'?content=true')['jobs']:
            city=(j.get('location') or {}).get('name') or ''
            item=job(name,j['title'],city,j['absolute_url'],j.get('first_published'),
                     clean(html.unescape(j.get('content') or '')))
            if item:
                item['company']=j.get('company_name') or name
                yield item
    elif kind=='Ashby':
        for j in get(f'https://api.ashbyhq.com/posting-api/job-board/{name}')['jobs']:
            if j.get('isListed',True):
                country=(((j.get('address') or {}).get('postalAddress') or {}).get('addressCountry'))
                yield job(name,j['title'],j.get('location') or ('France' if country else ''),j['jobUrl'],j.get('publishedAt'),j.get('descriptionPlain') or '',j.get('employmentType') or '',country)
    elif kind=='Lever':
        for j in get(f'https://api.lever.co/v0/postings/{name}?mode=json'):
            c=j['categories']
            body='\n'.join([j.get('descriptionPlain') or '']+[l['text']+'\n'+clean(l['content']) for l in j.get('lists',[])])
            yield job(name,j['text'],c.get('location') or '',j['hostedUrl'],j.get('createdAt'),body,c.get('commitment') or '',j.get('country'))
    else:
        base=f'https://api.smartrecruiters.com/v1/companies/{name}/postings'
        offset=0
        while True:
            page=get(f'{base}?country=fr&q=stage&limit=100&offset={offset}')
            for j in page['content']:
                link=base+'/'+j['id']
                loc=j['location']
                item=job(name,j['name'],loc.get('city') or 'France','https://jobs.smartrecruiters.com/'+name+'/'+j['id'],j.get('releasedDate'),country=loc.get('country'))
                if item:
                    detail=get(link)
                    item['body']='\n\n'.join(clean(v.get('text')) for k,v in detail['jobAd']['sections'].items() if k in ('qualifications','jobDescription','additionalInformation') and v)
                    yield item
            offset+=len(page['content'])
            if not page['content'] or offset>=page['totalFound']:
                break

def eligible(j):
    j.update(criteria(j['title']+'\n'+j.get('body','')))
    j['fourMonths']=4 in j['months']
    return j['fourMonths'] or (not j['months'] and unspecified(j['title']+'\n'+j.get('body','')))

def scan(name):
    try:
        return name,[j for j in fetch(name) if j],None
    except Exception as e:
        return name,[],('Vérifier les identifiants, le quota et la connexion' if name in OPTIONAL else str(e))

def data(refresh=False,path='radar.db',progress=None):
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

class Handler(BaseHTTPRequestHandler):
    def reply(self,body,mime='application/json'):
        self.send_response(200)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.path=='/api':
            self.reply(json.dumps(with_leads(data())).encode())
        elif self.path in ('/','/app.js','/style.css'):
            self.reply(Path(self.path[1:] or 'index.html').read_bytes(),{'/':'text/html','/app.js':'text/javascript','/style.css':'text/css'}[self.path])
        else:
            self.send_error(404)
    def do_POST(self):
        if self.path=='/refresh' and self.headers.get('X-Radar')=='1':
            self.send_response(200)
            self.send_header('Content-Type','application/x-ndjson')
            self.end_headers()
            def emit(event):
                self.wfile.write((json.dumps(event)+'\n').encode())
                self.wfile.flush()
            emit(dict(result=with_leads(data(True,progress=emit))))
        else:
            self.send_error(403)

if __name__=='__main__':
    print('http://127.0.0.1:5173',flush=True)
    HTTPServer(('127.0.0.1',5173),Handler).serve_forever()
