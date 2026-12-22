import os,tempfile,unittest
from unittest.mock import patch
from backend import providers as s
from backend.repository import data
from backend import discovery as d

class Discovery(unittest.TestCase):
    def test_external(self):
        def fake(url):
            if url==d.DIRECTORY:
                base=dict(title='Développeur Python d&#x27;applications',city='Tours',company='Exemple',country_code='FR',contract_label='Stage')
                return [dict(base,apply_url='https://jobs.lever.co/example/12'),
                        dict(base,apply_url='https://example.org/unknown'),
                        dict(base,apply_url='https://example.org/old',is_expired=True)]
            if 'api.lever' in url:
                return dict(description='Stage de 4 mois')
            if 'arbeitnow' in url:
                return dict(data=[dict(title='Stage Python',company_name='Autre',location='Paris',
                       description='Stage de 6 mois',url='https://example.org/six')])
            raise AssertionError(url)
        with tempfile.TemporaryDirectory() as folder,patch.object(s,'get',side_effect=fake),patch.object(s,'sources',dict.fromkeys(['JobShift','Arbeitnow'],'Multi-employeurs')):
            r=data(True,folder+'/db')
            self.assertFalse(any(v[1] for v in r['status'].values()))
            self.assertCountEqual([(j['company'],j['source']) for j in r['jobs']],[('Exemple','JobShift')]*2+[('Autre','Arbeitnow')])
            self.assertEqual([j['months'] for j in r['jobs'] if j['negotiation']],[[6]])
            self.assertCountEqual([j['fourMonths'] for j in r['jobs']],[True,False,False])
            self.assertTrue(r['jobs'][0]['market'])
            for result in (r, data(False, folder+'/db')):
                titles = {j['title'] for j in result['jobs'] if j['source']=='JobShift'}
                self.assertEqual(titles, {"Stage • Développeur Python d'applications"})

    def test_sources(self):
        with patch.dict(os.environ,FT_CLIENT_ID='test',FT_CLIENT_SECRET='test',SERPAPI_KEY='test'),patch.dict(s.sources,dict.fromkeys(d.OPTIONAL,'Multi-employeurs')):
            def fake(url):
                return dict(access_token='test',resultats=[dict(id='123',typeContrat='STG',intitule='Stage Data 4 mois',entreprise=dict(nom='Test'))],
                     jobs_results=[dict(title='Stage Data 4 mois',company_name='Test',location='Paris',apply_options=[dict(link='https://example.org/ok')])])
            for name in d.OPTIONAL:
                rows=list(d.market(name,fake,s.job,s.clean))
                self.assertEqual(len(rows),3)
                self.assertTrue(all(s.eligible(j) for j in rows))
                self.assertEqual(len(d.deduplicate(rows)),1)

    def test_duplicate(self):
        base=dict(company='Exemple',city='Paris',title='Stage IA',months=[4],url='https://example.org/a')
        self.assertEqual(d.deduplicate([dict(base,market=True,url='https://other.org/b'),base]),[base])

    def test_public_page(self):
        from backend.public_pages import description,read_page
        page='<script type="application/ld+json">{"@graph":[{"@type":"JobPosting","description":"<p>Stage de 4 mois</p>"}]}</script>'
        self.assertEqual(description(page,s.clean),'Stage de 4 mois')
        self.assertEqual(read_page('https://unknown.example/jobs/example',s.clean),'')

    def test_newly_eligible(self):
        with tempfile.TemporaryDirectory() as folder,patch.object(s,'sources',{'JobShift':'Multi-employeurs'}):
            item=s.job('JobShift','Stage Python','Paris','https://example.org/details','')
            with patch.object(s,'fetch',return_value=[item]):
                path=folder+'/db'
                self.assertFalse(data(True,path)['jobs'][0]['fourMonths'])
                item['body']='La durée du stage est de 6 mois, avec un minimum de 4 mois.'
                updated=data(True,path)['jobs'][0]
                self.assertFalse(updated['fresh'])
                self.assertTrue(updated['fourMonths'])
                self.assertEqual(updated['months'],[4,5,6])
                self.assertFalse(data(True,path)['jobs'][0]['fresh'])

    def test_company_priority(self):
        from backend.employers import specialist,discover
        self.assertTrue(specialist('Comcyber recrutement'))
        self.assertFalse(specialist('Sopra Steria'))
        rows=[dict(company='New',url='https://jobs.ashbyhq.com/new/123'),dict(company='Other',url='https://other.invalid/new/123')]
        self.assertEqual(list(discover(rows)),[('new','Ashby','New')])

    def test_visible_description(self):
        from backend.public_pages import description
        self.assertEqual(description('<main>Stage SOC de 4 mois</main>',s.clean),'Stage SOC de 4 mois')
        self.assertEqual(description('<article>Stage IA</article><article>Stage 4 mois</article>',s.clean),'')

    def test_external_leads(self):
        from backend.leads import with_leads,CHECKED,timedelta
        data=with_leads({'jobs':[]},CHECKED)
        self.assertEqual(len(data['jobs']),3)
        self.assertTrue(all(4 in j['months'] and 'Cybersécurité' in j['labels'] for j in data['jobs']))
        self.assertEqual(len(with_leads(data,CHECKED)['jobs']),3)
        self.assertFalse(with_leads({'jobs':[]},CHECKED+timedelta(days=30))['jobs'])

    def test_description(self):
        for title in ['Stage ingénieur systèmes', 'Stage Python']:
            item=s.job('alan',title,'Paris','https://example.org/a','','Analyse des alertes SOC et gestion IAM')
            self.assertEqual(item['cat'],'Cybersécurité')
        self.assertIsNone(s.job('alan','Stage marketing','Paris','https://example.org/a','',
                                'Nos expertises : SOC, IAM et cybersécurité.'))

    def test_manual(self):
        from backend.manual import manual_offer
        url='https://example.org/job'
        self.assertEqual(manual_offer(dict(url=url))['company'],'example.org')
        item=manual_offer(dict(url=url,body='Stage 6 mois au sein du SOC'))
        self.assertTrue(item['negotiation'])
        self.assertEqual(item['cat'],'Cybersécurité')
        for link in ['javascript:alert(1)','https:///','https://user:pass@example.org']:
            with self.assertRaises(ValueError):
                manual_offer(dict(url=link))
