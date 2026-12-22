"""Bounded public-page searches for French cybersecurity internships."""
from datetime import date
import html,json,re
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit
from urllib.error import HTTPError
from urllib.request import build_opener,Request
from .public_pages import Direct
from .taxonomy import classify
from .leads import LEADS

SEARCHES={
    'HelloWork · cyber':'https://www.hellowork.com/fr-fr/emploi/recherche.html?k=stage%20cybers%C3%A9curit%C3%A9&c=Stage',
    'Welcome to the Jungle · cyber':'https://www.welcometothejungle.com/fr/pages/emploi-cybersecurite',
}
TRACKED={'Suivi · '+lead['company']:lead for lead in LEADS}

def page(url):
    request=Request(url,headers={'User-Agent':'StageRadar/1.0 (personal internship search)','Accept':'text/html'})
    with build_opener(Direct()).open(request,timeout=6) as response:
        return response.read(3000000).decode('utf-8','replace')

class Links(HTMLParser):
    def __init__(self,base):
        super().__init__()
        self.base=base
        self.links={}
        self.current=None
    def handle_starttag(self,tag,attrs):
        if tag!='a':
            return
        self.current=None
        href=dict(attrs).get('href')
        if not href:
            return
        parsed=urlsplit(urljoin(self.base,href))
        if parsed.scheme!='https' or parsed.netloc!=urlsplit(self.base).netloc:
            return
        if re.fullmatch(r'/fr-fr/emplois/\d+\.html|/fr/companies/[\w-]+/jobs/[\w%-]+/?',parsed.path):
            self.current='https://'+parsed.netloc+parsed.path
            self.links.setdefault(self.current,'')
    def handle_data(self,text):
        if self.current:
            self.links[self.current]+=' '+text
    def handle_endtag(self,tag):
        if tag=='a':
            self.current=None

def posting(raw):
    for content in re.findall(r'<script\b[^>]*application/ld\+json[^>]*>(.*?)</script>',raw,re.I|re.S):
        try:
            queue=[json.loads(content)]
        except ValueError:
            continue
        while queue:
            node=queue.pop()
            if isinstance(node,list):
                queue.extend(node)
            elif isinstance(node,dict):
                if node.get('@type')=='JobPosting':
                    return node
                queue.append(node.get('@graph'))
    return {}

def expired(raw,meta):
    until=str(meta.get('validThrough') or '')[:10]
    return (bool(re.fullmatch(r'\d{4}-\d\d-\d\d',until)) and until<date.today().isoformat()) or bool(
        re.search(r"(?:cette (?:offre|annonce) (?:a expiré|est (?:expirée|pourvue)|n.est plus disponible)|this (?:job|position) is no longer available)",raw,re.I))

def check(lead,clean):
    link=lead.get('evidence',lead['url'])
    try:
        raw=page(link)
    except HTTPError as exc:
        if exc.code in (404,410):
            return []
        raise
    meta=posting(raw)
    if expired(raw,meta):
        return []
    visible=clean(re.sub(r'<(script|style|aside|footer)\b[^>]*>.*?</\1>','',raw,flags=re.I|re.S))
    text=' '.join(visible.split())
    if not re.search(r'\b(?:stage|stagiaire)\b',text,re.I) or not re.search(r'cyber|analyste soc',text,re.I):
        raise ValueError('Annonce non lisible')
    if not re.search(r'\b4(?:\s*(?:à|-|–)\s*6)?\s*mois\b',text,re.I):
        raise ValueError('Durée à reconfirmer')
    return [dict(lead,checked=date.today().isoformat(),market=True)]

def search(name,job,clean):
    base=SEARCHES[name]
    parser=Links(base)
    parser.feed(page(base))
    if not parser.links:
        raise ValueError('Aucune annonce lisible sur la page de recherche')
    candidates=sorted(parser.links,key=lambda u: not re.search('stage|intern',u+parser.links[u],re.I))
    read=0
    results=[]
    for url in candidates[:10]:
        try:
            raw=page(url)
        except HTTPError as exc:
            if exc.code in (403,429):
                raise
            continue
        except OSError:
            continue
        meta=posting(raw)
        if not meta:
            continue
        read+=1
        if expired(raw,meta):
            continue
        title=clean(meta.get('title'))
        body=clean(html.unescape(meta.get('description') or ''))
        if 'Cybersécurité' not in classify(title,body):
            continue
        locations=meta.get('jobLocation') or []
        if isinstance(locations,dict):
            locations=[locations]
        employer=meta.get('hiringOrganization') or {}
        company=employer.get('name') if isinstance(employer,dict) else None
        if not company:
            continue
        for location in locations:
            address=location.get('address') if isinstance(location,dict) else None
            if not isinstance(address,dict):
                continue
            country=address.get('addressCountry') or ''
            if isinstance(country,dict):
                country=country.get('name','')
            city=address.get('addressLocality') or ''
            contract='Intern' if 'INTERN' in str(meta.get('employmentType','')).upper() else ''
            item=job(name,title,city,url,meta.get('datePosted'),body,contract,country)
            if item:
                results.append(dict(item,company=company,market=True,source=name.split(' ·')[0]))
                break
    if not read:
        raise ValueError('Descriptions structurées indisponibles')
    return results
