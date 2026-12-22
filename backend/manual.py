"""Normalize pasted details locally, including offers behind a login."""
import re
from urllib.parse import urlsplit
from .providers import fold, idf, displayable
from .taxonomy import classify, start_date, remuneration
from .employers import specialist


def manual_offer(fields):
    url = fields['url'].strip()
    link = urlsplit(url)
    if (not url.startswith('https://') or not link.hostname or link.username is not None
            or re.search(r'[\s\\]', url)):
        raise ValueError('Invalid link')
    title = fields.get('title', '').strip() or 'Stage à vérifier'
    company = fields.get('company', '').strip() or link.hostname
    city = fields.get('city', '').strip()
    body = fields.get('body', '').strip()
    labels = classify(title, body) or {'Autre': []}
    text = title + '\n' + body
    job = dict(url=url, title=title, company=company, city=city, body=body,
               labels=labels, cat=next(iter(labels)), date='', fresh=False,
               source='Ajout personnel', cyberEmployer=specialist(company),
               idf=bool(re.search(idf, fold(city))), start=start_date(text),
               pay=remuneration(text))
    if not displayable(job):
        job['uncertain'] = True
    return job
