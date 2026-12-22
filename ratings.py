"""Employer review snapshots keyed by the exact recruiting board identifier."""

def indeed(slug, stars, count):
    return ('Indeed', f'https://fr.indeed.com/cmp/{slug}/reviews', stars, count)

def glassdoor(slug, stars, count):
    return ('Glassdoor', f'https://www.glassdoor.fr/Avis/{slug}.htm', stars, count)

# Each group keeps its own consultation date when adding newer snapshots.
DEC_2026 = {
    'SopraSteria1': indeed('Sopra-Steria',3.4,994),
    'Devoteam': indeed('Devoteam',3.5,164),
    'Wavestone1': indeed('Wavestone',3.6,105),
    'doctolib': indeed('Doctolib',3.6,61),
    'qonto': indeed('Qonto',4.1,12),
    'backmarket': indeed('Back-Market',4.3,10),
    'theodo': glassdoor('Theodo-Avis-E866149',4.4,103),
    'artefactjobs': glassdoor('Artefact-Avis-E1366034',4.1,207),
    'shifttechnology': glassdoor('Shift-Technology-Avis-E1369971',4.1,64),
    'winamax': glassdoor('Winamax-Avis-E750863',4.3,41),
    'contentsquare': glassdoor('Contentsquare-Avis-E1106723',3.3,158),
    'pennylane': glassdoor('Pennylane-France-Avis-E4171708',4.3,134),
    'scaleway': glassdoor('Scaleway-Avis-E1861876',3.0,163),
    'aircallioinc': glassdoor('Aircall-Avis-E1146674',3.5,84),
    'dataiku': glassdoor('Dataiku-Avis-E1037713',3.7,167),
    'dashlane': glassdoor('Dashlane-Avis-E779982',3.3,20),
}

def employer_rating(board):
    if board not in DEC_2026:
        return None
    source,url,stars,count=DEC_2026[board]
    return dict(source=source,url=url,stars=stars,count=count,checked='22/12/2026')
