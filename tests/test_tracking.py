import io, json, tempfile, unittest
from unittest.mock import Mock, patch
import server
from backend import tracking

URL='https://example.org/a'

class TestTracking(unittest.TestCase):
    def setUp(self):
        folder=tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        patcher=patch.object(tracking,'DATABASE',folder.name+'/tracking.db')
        patcher.start()
        self.addCleanup(patcher.stop)

    def post(self,body,radar='1',path='/tracking'):
        raw=body if isinstance(body,bytes) else json.dumps(body).encode()
        handler=Mock(path=path,headers={'X-Radar':radar,'Content-Length':str(len(raw))},rfile=io.BytesIO(raw))
        server.Handler.do_POST(handler)
        return handler

    def test_personal_offer(self):
        handler=self.post(dict(url=URL,body='Stage 6 mois au SOC'),path='/offer')
        job=json.loads(handler.reply.call_args.args[0])
        self.assertTrue(job['negotiation'])
        self.post(dict(records={URL:dict(personal=job,star=True)}))
        self.assertEqual(tracking.load()[URL]['personal'],job)

    def test_save_and_update(self):
        self.assertEqual(tracking.load(),{})
        self.post(dict(records={URL:dict(star=True)})).reply.assert_called_once()
        self.post(dict(records={URL:dict(star=False,note='Été')}))
        self.assertEqual(tracking.load(),{URL:dict(star=False,note='Été')})

    def test_import_keeps_saved_records(self):
        self.post(dict(records={URL:dict(note='new')}))
        self.post({'import':True,'records':{URL:dict(note='old'),URL+'b':dict(star=True)}})
        self.assertEqual(tracking.load(),{URL:dict(note='new'),URL+'b':dict(star=True)})

    def test_rejects(self):
        self.post(dict(records={URL:{}}),radar=None).send_error.assert_called_once_with(403)
        for body in (b'',b'{',[],{},dict(records=[]),dict(records={'javascript:x':{}}),dict(records={URL:'x'})):
            self.post(body).send_error.assert_called_once_with(400)
        self.assertEqual(tracking.load(),{})
