import json,tempfile,unittest
from unittest.mock import patch
from backend import providers as s
from backend.repository import data
from backend import web_jobs as w
from backend.leads import with_leads,CHECKED

class WebJobs(unittest.TestCase):
    def test_search(self):
        for name,base in w.SEARCHES.items():
            path='/fr-fr/emplois/123.html' if 'HelloWork' in name else '/fr/companies/example/jobs/stage-cyber_paris'
            listing={'@type':'JobPosting','title':'Stage cybersécurité','description':'Stage de 4 mois',
                     'jobLocation':{'address':{'addressLocality':'Paris','addressCountry':'FR'}},
                     'hiringOrganization':{'name':'Exemple'}}
            with patch('backend.web_jobs.page',side_effect=[
                '<a href="https://elsewhere.invalid'+path+'">Stage</a><a href="'+path+'">Stage</a>',
                '<script type="application/ld+json">'+json.dumps(listing)+'</script>']) as get:
                rows=list(s.fetch(name))
                self.assertEqual(len(rows),1)
                self.assertTrue(s.eligible(rows[0]))
                self.assertEqual(get.call_count,2)
                self.assertIn(base.split('/')[2],get.call_args.args[0])

    def test_saved_refresh(self):
        name=next(iter(w.TRACKED))
        with tempfile.TemporaryDirectory() as folder,patch.object(s,'sources',{name:'Multi-employeurs'}),patch('backend.web_jobs.page') as page:
            path=folder+'/db'
            page.return_value='Stage analyste SOC L1 en cybersécurité de 4 mois'
            first=data(True,path)
            self.assertTrue(first['jobs'][0]['checked'])
            data(False,path)
            self.assertEqual(page.call_count,1)
            page.side_effect=OSError('offline')
            self.assertTrue(data(True,path)['jobs'][0]['checkFailed'])
            page.side_effect=None
            page.return_value='Cette offre a expiré'
            final=with_leads(data(True,path),CHECKED)
            self.assertNotIn(w.TRACKED[name]['url'],[j['url'] for j in final['jobs']])

    def test_unreadable(self):
        with patch('backend.web_jobs.page',return_value='<main>Loading</main>'):
            with self.assertRaises(ValueError):
                list(s.fetch(next(iter(w.SEARCHES))))
            with self.assertRaises(ValueError):
                list(s.fetch(next(iter(w.TRACKED))))
