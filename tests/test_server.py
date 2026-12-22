from backend import taxonomy
import unittest,tempfile
from unittest.mock import patch
from backend import providers as s
from backend.repository import data

class TestRadar(unittest.TestCase):
    def test_refresh(self):
        def fake(url):
            if not isinstance(url,str):
                return {'access_token':'test','resultats':[]}
            if 'serpapi.com' in url:
                return {'jobs_results':[]}
            if 'githubusercontent' in url:
                return []
            if 'arbeitnow' in url:
                return {'data':[]}
            if 'greenhouse' in url:
                return dict(jobs=[dict(title='Stage NLP 4 mois',location=dict(name=city),
                    absolute_url='https://example.org/'+city,content='&lt;p&gt;Python&lt;/p&gt;')
                    for city in ('Paris','London')])
            if 'ashby' in url:
                return {'jobs':[dict(title='AI Intern 4 mois',location='Paris',jobUrl='https://example.org/a')]*2}
            if 'lever' in url:
                return [dict(text='Stage développeur 4 mois',categories=dict(location='Lyon'),hostedUrl='https://example.org/b')]
            if '?' in url:
                return dict(content=[dict(name='Stage cybersécurité 4 mois',location=dict(city='Puteaux',country='fr'),id='1')],totalFound=1)
            return dict(jobAd=dict(sections=dict(qualifications=dict(text='<p>Linux</p>'))))
        with patch('backend.web_jobs.check',return_value=[]) as check,patch('backend.web_jobs.search',return_value=[]) as search,tempfile.TemporaryDirectory() as d,patch.object(s,'get',side_effect=fake) as get:
            path=d+'/test.db'
            events=[]
            result=data(True,path,events.append)
            self.assertCountEqual([e['name'] for e in events],s.sources.keys())
            self.assertFalse(any(row[1] for row in result['status'].values()))
            jobs=result['jobs']
            self.assertEqual(len(jobs),3+len(s.boards['SmartRecruiters']))
            gh=[j for j in jobs if j['source']=='Greenhouse']
            self.assertEqual([(j['city'],j['body']) for j in gh],[('Paris','Python')])
            self.assertEqual(next(j['body'] for j in jobs if j['city']=='Puteaux'),'Linux')
            self.assertFalse(next(j['idf'] for j in jobs if j['city']=='Lyon'))
            get.reset_mock()
            self.assertEqual(data(False,path)['jobs'],jobs)
            get.assert_not_called()
            get.side_effect=check.side_effect=search.side_effect=OSError('offline')
            self.assertEqual(data(True,path)['jobs'],jobs)
    def test_filter(self):
        for title,city in [('CDI Python','Paris'),('Stage commercial','Paris'),('AI Intern 4 mois','London'),('Stage alternance cloud','Paris')]:
            self.assertIsNone(s.job('alan',title,city,'https://example.org',''))

    def test_topics(self):
        self.assertEqual(set(s.classify('Stage SOC et IA')),{'Cybersécurité','IA & Data'})
        self.assertFalse(s.classify('Stage développement commercial'))
        self.assertFalse(s.classify('Stage sécurité incendie'))
        self.assertIn('Web & mobile',s.classify('Stage développeur front-end')['Informatique'])

    def test_stream(self):
        import io,json
        from unittest.mock import Mock
        handler=Mock(path='/refresh',headers={'X-Radar':'1'},wfile=io.BytesIO())
        import server
        original=data
        with patch('backend.web_jobs.page',side_effect=OSError('offline')),patch.object(s,'get',side_effect=OSError('offline')),patch.object(server,'data',side_effect=lambda refresh,progress: original(refresh,':memory:',progress)):
            server.Handler.do_POST(handler)
        events=[json.loads(line) for line in handler.wfile.getvalue().splitlines()]
        self.assertCountEqual([e['name'] for e in events[:-1]],s.sources)
        self.assertTrue(all(e['error'] for e in events[:-1]))
        self.assertEqual(events[-1]['result']['sources'],s.sources)

    def test_criteria(self):
        self.assertEqual(s.criteria('Stage de 4 à 6 mois, Bac+4/5'),dict(months=[4,5,6],levels=[4,5]))
        self.assertEqual(s.criteria('M2, 6-month internship'),dict(levels=[5],months=[6]))
        self.assertEqual(s.criteria('Stage Python'),dict(levels=[],months=[]))

    def test_new(self):
        with tempfile.TemporaryDirectory() as d,patch.object(s,'sources',{'alan':'Ashby'}):
            path=d+'/test.db'
            item=s.job('alan','AI Intern 4 mois','Paris','https://example.org/a','')
            with patch.object(s,'fetch',return_value=[item]):
                self.assertTrue(data(True,path)['jobs'][0]['fresh'])
                self.assertTrue(data(False,path)['jobs'][0]['fresh'])
                self.assertFalse(data(True,path)['jobs'][0]['fresh'])

    def test_strict_duration(self):
        for text in ['Stage de quatre mois','4-month internship','Durée : 3 à 5 mois','Stage 4–6 mois']:
            self.assertIn(4,s.criteria(text)['months'])
        for text in ['Stage 6 mois','Stage','Stage 4 mois d’expérience','Stage 6 mois, 4 mois',
                     'Stage de plus de 4 mois','Stage 14 mois','Stage Bac+4 mois']:
            self.assertNotIn(4,s.criteria(text)['months'])

    def test_cache_filter(self):
        rows=[s.job('alan','AI Intern '+t,'Paris','https://example.org/'+str(i),'')
              for i,t in enumerate(['4 months','6 months',''])]
        with tempfile.TemporaryDirectory() as d,patch.object(s,'sources',{'alan':'Ashby'}),patch.object(s,'fetch',return_value=rows):
            events=[]
            result=data(True,d+'/db',events.append)
            self.assertEqual(events[0]['count'],3)
            self.assertEqual(result['status']['alan'][2],3)
            self.assertEqual([j['url'] for j in data(False,d+'/db')['jobs'] if not j['negotiation']],['https://example.org/0','https://example.org/2'])

    def test_start_date(self):
        for text,expected in [
            ('Stage de 4 mois à partir d’avril 2027','avril 2027'),
            ('Début du stage : le 1er mars 2027','1er mars 2027'),
            ('Démarrage prévu en septembre','septembre'),
            ('Start date: 2027-03-10','2027-03-10'),
            ('Starting in April 2027','April 2027'),
            ('Début : dès que possible','dès que possible'),
            ('Publié en mai 2026. Candidatures avant le 10/03/2027',None),
            ('Début à définir',None)]:
            self.assertEqual(taxonomy.start_date(text),expected,text)

    def test_pay(self):
        for text,expected in [
            ('Gratification : 1 200 € brut par mois','1 200 € brut par mois'),
            ('Rémunération mensuelle : 800 à 950 €','800 à 950 € par mois'),
            ('Gratification de stage : 4,35 €/h','4,35 €/h'),
            ('Salary: €900 per month','€900 per month'),
            ('Rémunération selon profil','selon profil'),
            ('Stage non rémunéré','Stage non rémunéré'),
            ('Tickets restaurant 10 €/jour',None),
            ('Transport 50 €/mois',None),
            ('Stage de 4 mois',None)]:
            self.assertEqual(taxonomy.remuneration(text),expected,text)

    def test_rating(self):
        from backend.ratings import DEC_2026, employer_rating
        self.assertTrue(set(DEC_2026)<=set(s.sources))
        self.assertIsNone(employer_rating('unknown'))
        for board in DEC_2026:
            r=employer_rating(board)
            self.assertTrue(0<r['stars']<=5 and r['count']>0)
            self.assertTrue(r['url'].startswith('https://'))

    def test_unknown_duration(self):
        for body in ['Stage 6 mois','Stage de six mois','Stage de 8 semaines','Stage 4 mois, 6 mois']:
            self.assertFalse(s.eligible(dict(title='Stage Python',body=body)))
        item=dict(title='Stage Python',body='6 mois d’expérience')
        self.assertTrue(s.eligible(item))
        self.assertFalse(item['fourMonths'])
