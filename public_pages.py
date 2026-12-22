"""Read structured JobPosting descriptions on known public application pages."""
import json,re,html
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.parse import urlsplit
from concurrent.futures import ThreadPoolExecutor

PATHS={
    **dict.fromkeys(['infomil.gestmax.fr','ansm-recrutement.gestmax.fr','recrutement-cantal.gestmax.fr'],'/'),
    'careers.flatchr.io':'/fr/company/', 'taleez.com':'/apply/',
    'recrutement.jcdecaux.fr':'/fr/annonce/', 'emploi.groupement-optic2000.fr':'/fr/annonce/',
    **dict.fromkeys(['galadrim.welcomekit.co','revolt-eco.welcomekit.co',
                     'careers.ateme.com','transatel.teamtailor.com','kerogofinance.teamtailor.com'],'/jobs/')
}

class Direct(HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

def description(page,clean):
    for content in re.findall(r'<script\b[^>]*application/ld\+json[^>]*>(.*?)</script>',page,re.I|re.S):
        try:
            obj=json.loads(content)
        except ValueError:
            continue
        pending=obj if isinstance(obj,list) else [obj]
        while pending:
            row=pending.pop()
            if not isinstance(row,dict):
                continue
            if isinstance(row.get('@graph'),list):
                pending.extend(row['@graph'])
            if row.get('@type')=='JobPosting' and isinstance(row.get('description'),str):
                if row["description"].strip():
                    return clean(html.unescape(row["description"]))
    # Use a single visible job article, avoiding related vacancies and navigation.
    stripped=re.sub(r'<(script|style|nav|footer|aside|noscript)\b[^>]*>.*?</\1>', '',page,flags=re.I|re.S)
    blocks=re.findall(r'<article\b[^>]*>(.*?)</article>',stripped,re.I|re.S)
    if not blocks:
        blocks=re.findall(r'<main\b[^>]*>(.*?)</main>',stripped,re.I|re.S)
    if len(blocks)!=1:
        return ''
    text=clean(blocks[0])
    text=re.split(r'autres offres|offres similaires|related jobs|similar jobs',text,flags=re.I)[0]
    return text if re.search(r'\b(stage|internship|stagiaire)\b',text,re.I) else ''

def read_page(url,clean):
    parsed=urlsplit(url)
    prefix=PATHS.get(parsed.netloc)
    if parsed.scheme!='https' or not prefix or not parsed.path.startswith(prefix) or '..' in parsed.path:
        return ''
    request=Request(url,headers={'User-Agent':'StageRadar/1.0 (personal internship search)'})
    with build_opener(Direct()).open(request,timeout=5) as response:
        return description(response.read(2000000).decode('utf8','replace'),clean)

def complete(rows,clean):
    groups={}
    for row in rows:
        host=urlsplit(row['url']).netloc
        if not row['body'] and host in PATHS:
            groups.setdefault(host,[]).append(row)
    def fill(group):
        for row in group[:32]:
            try:
                row['body']=read_page(row['url'],clean)
            except (OSError,ValueError) as exc:
                if getattr(exc,'code',None) in (403,429) or isinstance(exc,TimeoutError):
                    break
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(fill,groups.values()))
