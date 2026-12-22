"""Fetch and normalize listings from configured recruiting sources."""
import datetime, html, json, re, unicodedata
from urllib.request import urlopen
from . import web_jobs
from .discovery import ACTIVE as AGGREGATORS, OPTIONAL, market
from .employers import BOARDS as boards, specialist
from .taxonomy import classify, criteria, unspecified

ACTIVE = [*AGGREGATORS, *web_jobs.SEARCHES, *web_jobs.TRACKED]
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
    labels = classify(title, body)
    # SmartRecruiters exposes the description only on its detail endpoint.
    if not labels and not (sources.get(name)=='SmartRecruiters' and re.search(r'system|infrastructure|identit|securit',t)):
        return
    cat = next(iter(labels), None)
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
                    if classify(item["title"], item["body"]):
                        yield item
            offset+=len(page['content'])
            if not page['content'] or offset>=page['totalFound']:
                break

def eligible(j):
    j.update(criteria(j['title']+'\n'+j.get('body','')))
    j['fourMonths']=4 in j['months']
    return j['fourMonths'] or (not j['months'] and unspecified(j['title']+'\n'+j.get('body','')))

def displayable(j):
    compatible = eligible(j)
    j['negotiation'] = bool(j['months']) and not j['fourMonths']
    return compatible or j['negotiation']

def scan(name):
    try:
        return name,[j for j in fetch(name) if j],None
    except Exception as e:
        return name,[],('Vérifier les identifiants, le quota et la connexion' if name in OPTIONAL else str(e))
