"""Public recruiting board IDs. The refresh status records actual API availability."""
import re

BOARDS = {
    'Ashby': [
        'doctolib', 'backmarket', 'alan', 'frontcareers', 'arago',
        'mistral.ai', 'pennylane', 'maki', 'noialabs', 'ledger',
        'comand-ai', 'skiffra', 'illumio', 'semperis', 'horizon3ai',
        'filigran', 'sosafe', 'abnormal.ai', 'netbird', 'vanta',
        'Escape', 'snyk', 'tenex', 'projecteleven', 'aisle',
        'marsorobotics', 'prelude', 'lifen', 'harmattan-ai', 'finary',
        'alassio', 'cohere', 'Omnea', 'remanence', 'inbolt.com',
        'joko', 'vizzia', 'scoreplay', 'alta-ares', 'dust',
        'sifflet', 'bitstack', 'zefir', 'hexa', 'lemrock',
        'twin-so', 'nabla', 'alma', 'hcompany', 'happyrobot.ai',
        'openai', 'fullenrich', 'luopay', 'checkout.com', 'upflow',
        'vocca', 'n8n', 'moss', 'glia', 'cuspai',
        'resend',
    ],
    'Lever': [
        'scaleway', 'bigblue', 'qonto', 'contentsquare', 'theodo',
        'winamax', 'palantir', 'malt', 'foresea-technologies', 'odaseva',
        'doctrine', 'veepee', 'ekimetrics', '360learning', 'ajax',
        'pigment', 'safran-ai', 'outsight', 'equativ', 'Pretto',
        'sonarsource', 'foxitsoftware', 'kpler', 'heetch', 'Beamy',
        'dilitrust',
    ],
    'SmartRecruiters': [
        'Wavestone1', 'SopraSteria1', 'Devoteam', 'Sia', 'Rydge',
        'OCTOTechnology', 'ADVENS', 'VeoliaEnvironnementSA', 'Coface', 'Averna1',
        'ALTEN', 'ASSYSTEM', 'aumovio', 'socotec', 'MONEXT',
        'Talan', 'citech', 'everience', 'Iliad-Free', 'eurofins',
        'somfygroup', 'staubligroup', 'TechnicAtome', 'BoschGroup', 'Labelium',
        'BUT2', 'SMCP', 'SQLI1',
    ],
    'Greenhouse': [
        'dataiku', 'mirakl', 'shifttechnology', 'dashlane', 'artefactjobs',
        'deliveroo', 'valtech', 'aircallioinc', 'anaplan', 'tenableinc',
        'cloudflare', 'zscaler', 'commvault', 'tanium', 'pingidentity',
        'knowbe4', 'beyondtrust', 'dragos', 'recordedfuture', 'bugcrowd',
        'idnow', 'ddome', 'decathlontechnology', 'capfigroupe', 'telnyx54',
        'purestorage', 'verkada', 'sigmacomputing', 'ivalua', 'coreview',
        'anthropic', 'wppmedia', 'quberesearchandtechnologies', 'gitlab', 'talkdesk2',
    ],
}

NAMES={'ddome':'DataDome','tenableinc':'Tenable','SopraSteria1':'Sopra Steria',
       'artefactjobs':'Artefact','aircallioinc':'Aircall','ADVENS':'Advens',
       'OCTOTechnology':'OCTO Technology','frontcareers':'Front','SQLI1':'SQLI',
       'Averna1':'Averna','BUT2':'BUT','Wavestone1':'Wavestone','backmarket':'Back Market'}
CYBER=set("""airbusprotect advens ledger illumio semperis horizon3ai filigran sosafe abnormalai netbird vanta escape
    snyk tenex projecteleven aisle tenable tenableinc cloudflare zscaler commvault tanium pingidentity
    knowbe4 beyondtrust dragos recordedfuture bugcrowd ddome datadome odaseva dashlane comcyber
    comcyberrecrutement anssi sekoia sekoiaio orangeCyberdefense stormshield gitguardian wallix
    yeswehack harfanglab neverhack iTracing watchguard withsecure eset fortinet paloaltonetworks
    cyberark sentineLone crowdstrike proofpoint checkpoint sophos thalescybersecurity""".lower().split())

def key(name):
    return re.sub('[^a-z0-9]','',name.lower())

def specialist(name):
    return key(name) in CYBER

def discover(rows):
    """Recognize supported public board identifiers, never request feed-supplied hosts."""
    from urllib.parse import urlsplit
    hosts={'jobs.lever.co':'Lever','jobs.ashbyhq.com':'Ashby',
           'jobs.smartrecruiters.com':'SmartRecruiters',
           'boards.greenhouse.io':'Greenhouse','job-boards.greenhouse.io':'Greenhouse'}
    for row in rows:
        parsed=urlsplit(row['url'])
        parts=parsed.path.strip('/').split('/')
        if parsed.netloc in hosts and len(parts)>=2 and re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]{0,64}',parts[0]):
            yield parts[0],hosts[parsed.netloc],row['company']
