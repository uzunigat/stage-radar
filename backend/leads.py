"""Short-lived, manually researched leads. Dates refer to source checks, not deadlines."""
from datetime import date, timedelta
from .taxonomy import classify,criteria
from .discovery import deduplicate
from .employers import specialist

CHECKED=date(2026,12,22)
LEADS=[
    dict(company='Airbus Protect',city='Élancourt',idf=True,source='Écoles-Entreprises',
         title='Stage 2027 · Analyste SOC L1',date='',start='Février 2027 souhaité, flexible',
         url='https://ag.wd3.myworkdayjobs.com/de-DE/Airbus/job/Paris-Area/Stage-2027---Stagiaire-Analyste-SOC-L1---All-Gender-_JR10449557',
         evidence='https://www.ee-francoallemand.com/fr/offres/stage-2027-stagiaire-analyste-soc-l1-all-gender?country=all&domain=all&region=all&type=all',
         body='Stage de 4 mois. Bac +2/3 en cybersécurité ou domaine proche. Qualification des alertes SOC et amélioration des procédures de traitement. Habilitation de sécurité ou éligibilité requise.'),
    dict(company='Cegelec Projets Espace et Hydrogène',city='Saint-Denis (93)',idf=True,source='HelloWork',
         title='Stage · Ingénieur cybersécurité',date='2026-12-16',start=None,
         url='https://jobs.vinci.com/fr/emploi/saint-denis/ingenieur-cybersecurite-stage-f-h/1440/47884222976',
         evidence='https://www.hellowork.com/fr-fr/emplois/86571591.html',
         body='Durée : 4 mois selon HelloWork. Bac +5. Accompagnement des équipes projet sur les exigences SSI, les architectures sécurisées et la conformité. Référence VINCI 2026.12/CPEH-IT-135930.'),
    dict(company='Siemens France',city='Wittelsheim',idf=False,source='Welcome to the Jungle',
         title='Stage · Cybersécurité IT/OT',date='',start='Février 2027',
         url='https://www.welcometothejungle.com/fr/companies/siemens-france/jobs/stage-cybersecurite-it-ot-h-f_wittelsheim',
         body='Stage de 4 à 6 mois. Bac +3 à Bac +5. Analyse des accès distants et des flux réseau industriels, évaluation des risques et automatisation du suivi avec Python, PowerShell ou SQL.')
]

def with_leads(result,today=None):
    today=today or date.today()
    if not CHECKED<=today<CHECKED+timedelta(days=30):
        return result
    additions=[]
    for lead in LEADS:
        status=result.get('status',{}).get('Suivi · '+lead['company'])
        if status and status[0]:
            continue
        labels=classify(lead['title'])
        facts=criteria(lead['body'])
        if labels and 4 in facts['months']:
            additions.append(dict(lead,**facts,labels=labels,cat=next(iter(labels)),fourMonths=True,
                                  fresh=False,manual=CHECKED.isoformat(),cyberEmployer=specialist(lead['company'])))
    # Keep automatic results when an application link is already present.
    known={j['url'] for j in result['jobs']}
    result['jobs']=deduplicate(result['jobs']+[j for j in additions if j['url'] not in known])
    return result
