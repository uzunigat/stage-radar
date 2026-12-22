"""Cross-employer sources. Network requests only happen during manual refresh."""
from .employers import specialist
import os
import re
from urllib.parse import urlencode, urlsplit, parse_qsl
from urllib.request import Request

DIRECTORY='https://raw.githubusercontent.com/Jobshift/Alternances-Stages-France-2026/main/listings.json'
OPTIONAL={'France Travail':('FT_CLIENT_ID','FT_CLIENT_SECRET'),'Google Jobs':('SERPAPI_KEY',)}
ACTIVE=['JobShift','Arbeitnow']+[k for k,v in OPTIONAL.items() if all(os.getenv(x) for x in v)]
QUERIES=['stage cybersécurité','stage informatique','stage intelligence artificielle']

def enrich(url,get,clean):
    """Only request fixed API hosts, never arbitrary URLs supplied by a feed."""
    parsed=urlsplit(url)
    parts=parsed.path.strip('/').split('/')
    if not all(re.fullmatch('[a-zA-Z0-9._-]+',part) and part not in ('.','..') for part in parts):
        return ''
    if parsed.hostname=='jobs.smartrecruiters.com' and len(parts)==2:
        board,slug=parts
        post=slug.split('-')[0]
        sections=get(f'https://api.smartrecruiters.com/v1/companies/{board}/postings/{post}')['jobAd']['sections']
        return '\n'.join(clean(v.get('text')) for v in sections.values() if v)
    if parsed.hostname=='jobs.lever.co' and len(parts)>=2:
        post=get(f'https://api.lever.co/v0/postings/{parts[0]}/{parts[1]}?mode=json')
        return clean(post.get('description'))+'\n'+clean(post.get('additional'))
    if parsed.hostname in ('boards.greenhouse.io','job-boards.greenhouse.io') and len(parts)==3 and parts[1]=='jobs':
        post=get(f'https://boards-api.greenhouse.io/v1/boards/{parts[0]}/jobs/{parts[2]}')
        from html import unescape
        return clean(unescape(post['content']))
    return None

def market(name,get,job,clean):
    def make(company,title,city,url,date,description='',contract='',country=''):
        if not company or not title or not url or not url.startswith('https://'):
            return
        item=job(name,title,city or 'France',url,date,clean(description),contract,country)
        if item:
            item.update(company=company,market=True,source=name)
            if contract.lower()=='stage' and 'stage' not in title.lower():
                item['title']='Stage • '+title
            return item

    if name=='JobShift':
        from .public_pages import complete
        candidates=[]
        budget=24
        for row in sorted(get(DIRECTORY),key=lambda r:not specialist(r.get('company') or '')):
            if (row.get('is_expired') or row.get('removed_at') or row.get('is_cfa_or_school')
                or row.get('contract_label')!='Stage' or row.get('country_code')!='FR'):
                continue
            item=make(row.get('company'),row['title'],row.get('city') or row.get('location'),
                      row.get('apply_url') or row.get('selected_apply_url'),row.get('posted_at'),
                      row.get('description'),'Stage','FR')
            if not item:
                continue
            if budget and not item['body']:
                try:
                    body=enrich(item['url'],get,clean)
                    if body is not None:
                        budget-=1
                        item['body']=body
                except (OSError,ValueError,KeyError,TypeError):
                    budget-=1
            candidates.append(item)
        complete(candidates,clean)
        yield from candidates
    elif name=='Arbeitnow':
        for page in range(1,4):
            result=get(f'https://www.arbeitnow.com/api/job-board-api?page={page}')
            for row in result['data']:
                yield make(row['company_name'],row['title'],row.get('location'),row['url'],
                           row.get('created_at'),row.get('description'),' '.join(row.get('job_types') or []))
            if not result.get('links',{}).get('next'):
                break
    elif name=='France Travail':
        form=urlencode(dict(grant_type='client_credentials',client_id=os.environ['FT_CLIENT_ID'],
                            client_secret=os.environ['FT_CLIENT_SECRET'],scope='api_offresdemploiv2 o2dsoffre')).encode()
        token=get(Request('https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=/partenaire',data=form))['access_token']
        for q in QUERIES:
            params=urlencode(dict(motsCles=q,range='0-149'))
            result=get(Request('https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search?'+params,
                               headers={'Authorization':'Bearer '+token,'Accept':'application/json'}))
            for row in result.get('resultats',[]):
                if row.get('typeContrat') not in ('STG','STA') and 'stage' not in (row.get('typeContratLibelle') or '').lower():
                    continue
                place=row.get('lieuTravail') or {}
                if place.get('pays') and place['pays'].lower() not in ('france','fr'):
                    continue
                yield make((row.get('entreprise') or {}).get('nom') or 'Employeur confidentiel',
                           row['intitule'],place.get('libelle'),(row.get('origineOffre') or {}).get('urlOrigine')
                           or 'https://candidat.francetravail.fr/offres/recherche/detail/'+row['id'],
                           row.get('dateCreation'),row.get('description'),'Stage','FR')
    elif name=='Google Jobs':
        for q in QUERIES:
            params=urlencode(dict(engine='google_jobs',q=q,location='France',hl='fr',gl='fr',
                                  api_key=os.environ['SERPAPI_KEY']))
            result=get('https://serpapi.com/search.json?'+params)
            if 'error' in result and "hasn't returned any results" not in result['error']:
                raise ValueError('Recherche Google Jobs indisponible')
            for row in result.get('jobs_results',[]):
                link=next((x['link'] for x in row.get('apply_options',[]) if x.get('link','').startswith('https://')),None)
                yield make(row['company_name'],row['title'],row.get('location'),link,None,row.get('description'))

def deduplicate(rows):
    direct=[r for r in rows if not r.get('market')]
    output=[]
    urls=set()
    signatures=set()
    for row in direct+[r for r in rows if r.get('market')]:
        u=urlsplit(row['url'])
        params=sorted((k,v) for k,v in parse_qsl(u.query) if not k.startswith('utm_') and k not in ('ref','source','gh_src','trk'))
        key=(u.netloc.lower(),u.path.rstrip('/'),tuple(params),u.fragment)
        def norm(s):
            return re.sub(r'[^\w]+','',s.casefold())
        signature=(norm(row['company']),norm(row['title']),norm(row['city'].split(',')[0]),tuple(row['months']))
        if key in urls or (row.get('market') and signature in signatures and not row['company'].startswith('Employeur confidentiel')):
            continue
        urls.add(key)
        signatures.add(signature)
        output.append(row)
    return output
