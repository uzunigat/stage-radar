import re
import unicodedata

RULES = {
    'Cybersécurité': {
        'SOC & détection': r'\b(soc|siem|edr|dfir)\b|incident response|threat hunting',
        'Audit & pentest': r'pentest|penetration test|audit de securite|red team',
        'Gouvernance & risques': r'\b(grc|iam|iso 27001)\b|risques cyber',
        'Sécurité technique': r'cyber|cryptogr|infosec|devsecops|appsec|(?:cloud|network|information|it|application) security|securite (?:des |du )?(?:informatique|reseau|system|cloud)|\bsecurity engineer',
    },
    'IA & Data': {
        'IA générative & NLP': r'\b(nlp|llms?|rag|genai)\b|generative ai|ia generative',
        'Machine learning': r'\b(ml|mlops|ai|ia)\b|machine learning|deep learning|computer vision|intelligence artificielle|artificial intelligence',
        'Data engineering': r'data (engineer|platform|pipeline)|ingenieur data',
        'Analyse & science des données': r'data (analy|scien)|analyse de donnees|business intelligence|\bbi\b',
    },
    'Informatique': {
        'Cloud & DevOps': r'cloud|devops|kubernetes|\bsre\b|infra(structure)?\s+it',
        'Web & mobile': r'full.?stack|back.?end|front.?end|\b(web|ios|android|react)\b|developpeur mobile',
        'Systèmes & réseaux': r'reseau|network engineer|systemes? et reseaux|administrateur system|system engineer|embarque|embedded|robotique',
        'Logiciel & QA': r'software|logiciel|python|java|\bqa\b|developpeur|developer|programmation|developpement applicatif',
    }
}

def classify(title):
    t = unicodedata.normalize('NFKD',title.lower()).encode('ascii','ignore').decode()
    labels = {group:[label for label,pattern in rules.items() if re.search(pattern,t)]
              for group,rules in RULES.items()}
    if not any(labels.values()):
        if re.search(r'\bdata\b',t):
            labels['IA & Data']=['Data']
        elif re.search(r'informatique|\bit\b|infrastructure numerique',t):
            labels['Informatique']=['Informatique générale']
    return {k:v for k,v in labels.items() if v}

def criteria(text):
    """Extract explicit mentions. Missing information remains selectable."""
    levels, months = set(), set()
    for match in re.finditer(r'\bbac\s*\+\s*([2-5])\b(?:\s*(à|-|/|ou)\s*(?:bac\s*)?\+?([2-5])\b)?', text, re.I):
        start, sep, end = match.groups()
        levels.add(int(start))
        if end:
            levels.add(int(end))
            if sep.lower() in ('à','-'):
                levels.update(range(int(start),int(end)+1))
    for year in re.findall(r'\bm(?:aster\s*)?([12])\b',text,re.I):
        levels.add(3+int(year))
    return dict(levels=sorted(levels),months=duration(text))

def duration(text):
    numbers={word:str(i) for words in ('un deux trois quatre cinq six sept huit neuf dix onze douze','one two three four five six seven eight nine ten eleven twelve') for i,word in enumerate(words.split(),1)}
    text=re.sub(r'\b('+'|'.join(numbers)+r')\b(?=\s*(?:months?|mois)\b)',lambda m:numbers[m[0]],text.lower())
    text = re.sub(r'\b([5-9]|1[0-2]) mois,?\s+avec un minimum de 4 mois\b',r'4 à \1 mois',text)
    pattern = r'(?<![\d.,+])\b([1-9]|1[0-2])(?:\s*(?:à|to|[-–]|et|and)\s*([1-9]|1[0-2]))?[\s-]*(?:mois|months?)\b'
    candidates=[]
    for match in re.finditer(pattern,text):
        before=text[max(0,match.start()-65):match.start()]
        after=text[match.end():match.end()+45]
        if re.search(r"(?:expérience|experience|préavis|notice|il y a|depuis|within|plus de|more than|moins de|less than|pas de|not|over|under)\s*(?:de|:)?\s*$",before):
            continue
        if re.match(r"\s*(?:d['’ ]expérience|(?:of )?(?:prior )?experience|ago|de préavis|après|avant|plus tard|de période d.essai)",after):
            continue
        if not (re.search(r'\b(stage|internship|intern|durée|duration|stagiaire|pfe)\b',before)
                or re.match(r'\s*(?:internship|stage|intern)\b',after)
                or not before.strip()):
            continue
        a,b=match.groups()
        candidates.append(set(range(int(a),int(b or a)+1)))
    return sorted(set.intersection(*candidates)) if candidates else []

_MONTH = (r'janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre|'
          r'january|february|march|april|may|june|july|august|september|october|november|december')
_DATE = (rf'(?:20\d\d-\d\d-\d\d|(?:\d{{1,2}}/)?\d{{1,2}}/20\d\d|'
         rf'(?:(?:d[ée]but|mi[- ]|fin|early|late|mid[- ]|\d{{1,2}}(?:er)?)\s*)?'
         rf'(?:{_MONTH})(?:\s+\d{{1,2}}(?:st|nd|rd|th)?\b,?)?(?:\s+20\d\d)?)')
_START = re.compile(
    r"\b(?:date de d[ée]but|d[ée]but(?: du stage| de stage)?|d[ée]marrage|commence(?:ra|ment)?|"
    r"[àa] partir (?:de |du |d['’])|d[èe]s |start(?:ing)?(?: date)?|internship from|poste à pourvoir)"
    r"\s*(?:souhait[ée]e?|pr[ée]vu[e]?|possible|pr[ée]f[ée]r[ée]e?)?\s*[:–-]?\s*"
    r"(?:(?:le|en|au|in|on|from|entre)\s+)?"
    rf"(?P<value>{_DATE}(?:\s*(?:ou|or|à|et|and|to|[-–/])\s*{_DATE})?|"
    r"asap|as soon as possible|imm[ée]diatement|d[èe]s que possible|d[èe]s maintenant)\b",re.I)

def start_date(text):
    """Only use explicit start cues. Never infer a year from publication."""
    match = _START.search(text)
    if not match:
        return None
    value = ' '.join(match['value'].split())
    if value.lower() in ('asap','as soon as possible'):
        return 'Dès que possible'
    return value

_NUMBER = r'\d+(?:[ .,’]\d{3})*(?:[.,]\d{1,2})?\s*[kK]?'
_CURRENCY = r'(?:€|euros?\b|eur\b)'
_AMOUNT = rf'(?:{_CURRENCY}\s*{_NUMBER}|{_NUMBER}\s*{_CURRENCY})'
_PERIOD = r'(?:(?:/|par|per)\s*(?:mois|heure|jour|semaine|an|month|hour|year|day|h|hr)|mensuel(?:le)?s?|annuel(?:le)?s?|monthly|hourly)\b'
_BASIS = r'(?:brut[e]?s?|net(?:te)?s?|gross)\b'
_PAY = re.compile(
    rf'(?:\b(?:r[ée]mun[ée]ration|gratification|indemnit[ée] de stage|salaire|salary|stipend|compensation|pay|r[ée]mun[ée][e]?)\b'
    rf'(?P<qualifier>(?:\s+(?:de stage|{_PERIOD}|{_BASIS}))*)\s*[:–-]?\s*'
    rf'(?P<value>(?:(?:de|entre|from|between|à partir de|jusqu’à|jusqu’à hauteur de)\s+)?'
    rf'(?:(?:{_AMOUNT}|{_NUMBER})\s*(?:à|et|to|and|[-–])\s*)?{_AMOUNT}'
    rf'(?:\s*(?:{_BASIS}|{_PERIOD}))*|selon (?:le )?(?:profil|barème|niveau)|minimum légal))'
    rf'|(?P<standalone>{_AMOUNT}\s*(?:{_BASIS}\s*)?{_PERIOD}(?:\s*{_BASIS})?)',re.I)

def remuneration(text):
    """Keep the stated currency, frequency and gross/net basis without conversion."""
    for line in text.splitlines():
        line=' '.join(line.split())
        for match in _PAY.finditer(line):
            if match['value']:
                qualifier=re.sub('de stage','',match['qualifier'],flags=re.I).strip()
                qualifier=re.sub('mensuelles?', 'par mois', qualifier, flags=re.I)
                qualifier=re.sub('annuelles?', 'par an', qualifier, flags=re.I)
                return (match['value'].strip()+' '+qualifier).strip()
            if not re.search(r'transport|ticket|repas|restaurant|food|meal|budget|logement|rembourse|bonus|prime|télétravail',line,re.I):
                return match['standalone'].strip()
    if re.search(r'\b(?:stage non rémunéré|unpaid internship)\b',text,re.I):
        return 'Stage non rémunéré'
    return None


def unspecified(text):
    """Do not treat conflicting or unparsed duration statements as missing."""
    pattern=r"\b(?:\d+|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|one|two|three|four|five|seven|eight|nine|ten|eleven|twelve)[\s-]*(?:mois|months?|semaines?|weeks?)\b"
    for m in re.finditer(pattern,text,re.I):
        if re.match(r"\s*(?:d['’ ]expérience|(?:of )?(?:prior )?experience|ago|de préavis)",text[m.end():],re.I):
            continue
        if re.search(r"(?:il y a|depuis|expérience de|experience of)\s*$",text[:m.start()],re.I):
            continue
        return False
    return True
