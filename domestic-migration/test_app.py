import unittest, os, tempfile, json, io, uuid, sqlite3
from pathlib import Path
from cryptography.fernet import Fernet
from app import application
class TestIntake(unittest.TestCase):
 def setUp(self):
    self.tmp=tempfile.TemporaryDirectory()
    self.db=str(Path(self.tmp.name)/'test.sqlite')
    self.key=Fernet.generate_key()
    os.environ.update(MATCHON_DB=self.db,MATCHON_DATA_KEY=self.key.decode(),MATCHON_ENABLE_CAPTURE='yes',MATCHON_ORIGIN='https://test.invalid')
    self.body={'requestId':str(uuid.uuid4()),'source':'matchon','consultationType':'예비창업 · 가맹 상담','privacyConsent':'동의','name':'테스트','phone':'010-0000-0000','email':'test@example.invalid','region':'테스트 지역'}
 def tearDown(self):self.tmp.cleanup()
 def request(self,body,origin='https://test.invalid',method='POST'):
    raw=json.dumps(body).encode(); status=[]
    env={'PATH_INFO':'/api/inquiries','REQUEST_METHOD':method,'HTTP_ORIGIN':origin,'REMOTE_ADDR':'127.0.0.1','CONTENT_TYPE':'application/json','CONTENT_LENGTH':str(len(raw)),'wsgi.input':io.BytesIO(raw)}
    result=json.loads(b''.join(application(env,lambda s,h:status.append(s))))
    return int(status[0].split()[0]),result
 def test_store_and_idempotency(self):
    code,r=self.request(self.body);self.assertEqual(code,201);self.assertTrue(r['id'].startswith('M-'))
    self.assertEqual(self.request(self.body),(200,r))
    with sqlite3.connect(self.db) as c:
      row=c.execute('SELECT encrypted, state, consent_version FROM leads').fetchone()
      self.assertEqual(c.execute('SELECT COUNT(*) FROM leads').fetchone()[0],1)
      self.assertEqual(json.loads(Fernet(self.key).decrypt(row[0]))['data']['name'],'테스트')
      self.assertNotIn(b'test@example.invalid',row[0])
      self.assertEqual(row[1],'접수');self.assertTrue(row[2])
    self.assertEqual(self.request(dict(self.body,name='변경'))[0],409)
 def test_validation(self):
    self.assertEqual(self.request(dict(self.body,privacyConsent=''))[0],400)
    self.assertEqual(self.request(dict(self.body,phone='invalid'))[0],400)
    self.assertEqual(self.request(dict(self.body,website='spam'))[0],400)
    self.assertEqual(self.request(self.body,'https://other.invalid')[0],403)
    self.assertEqual(self.request(self.body,method='GET')[0],405)
 def test_disabled(self):
    os.environ['MATCHON_ENABLE_CAPTURE']='no'
    self.assertEqual(self.request(self.body)[0],503)
 def test_omogari(self):
    base={'source':'omogari','consent':'on','name':'테스트','phone':'010-0000-0000'}
    for category,more in [('restaurant',{'businessName':'테스트','region':'테스트'}),('b2b',{'businessName':'테스트','email':'test@example.invalid','message':'테스트'}),('franchise',{'region':'테스트'})]:
      self.assertEqual(self.request(dict(base,category=category,requestId=str(uuid.uuid4()),**more))[0],201)
 def test_rate_limit(self):
    for i in range(30):self.assertEqual(self.request(dict(self.body,requestId=str(uuid.uuid4())))[0],201)
    self.assertEqual(self.request(dict(self.body,requestId=str(uuid.uuid4())))[0],429)
if __name__=='__main__':unittest.main()
