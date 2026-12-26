"""Domestic-server intake/CRM staging backend; deploy behind TLS after approval."""
import os, json, re, uuid, sqlite3, hmac, hashlib, base64, argparse
from datetime import datetime, timezone, timedelta
from pathlib import Path
from cryptography.fernet import Fernet

LIMIT=16384
POLICY='2026-12-27-draft-90d'
TYPES={'가맹본사 · 브랜드 확장','예비창업 · 가맹 상담','업종변경 상담','샵인샵 가능 상담','점포 · 상권 매칭','사업 파트너 · 제휴 상담'}
OMOS={'restaurant','b2b','franchise'}
FIELDS={'name':100,'phone':40,'email':254,'region':200,'company':200,'interest':200,'scope':300,'message':2000,'보증금(만원)':40,'월세(만원)':40,'권리금(만원)':40,'상가 상태':50,'시설 및 집기':500,'businessName':200,'role':100,'product':100,'timing':100,'stage':100}
STATES={'접수','검토','적격','연결대기','연결완료','계약확인','종료'}
TRANSITIONS={'접수':{'검토','종료'},'검토':{'적격','종료'},'적격':{'연결대기','종료'},'연결대기':{'연결완료','종료'},'연결완료':{'계약확인','종료'},'계약확인':{'종료'},'종료':set()}

def now():
    return datetime.now(timezone.utc).isoformat()
def config():
    key=os.environ['MATCHON_DATA_KEY'].encode()
    cipher=Fernet(key)
    db=Path(os.environ['MATCHON_DB']).expanduser().resolve()
    if not db.parent.is_dir(): raise RuntimeError('Create private data directory first')
    return db,cipher,base64.urlsafe_b64decode(key)
def connect(path):
    os.umask(0o077)
    con=sqlite3.connect(path,timeout=10)
    con.execute('PRAGMA foreign_keys=ON')
    con.execute('PRAGMA secure_delete=ON')
    con.executescript("""
    CREATE TABLE IF NOT EXISTS leads(id TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, digest TEXT NOT NULL,
    created TEXT NOT NULL, source TEXT NOT NULL, category TEXT NOT NULL, encrypted BLOB NOT NULL,
    consent_version TEXT NOT NULL, state TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    created TEXT NOT NULL, state TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS attempts(client TEXT NOT NULL, created TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS attempts_t ON attempts(client,created);
    """)
    return con
def validate(o):
    if not isinstance(o,dict): raise ValueError('invalid')
    if o.get('website'): raise ValueError('invalid')
    rid=str(uuid.UUID(o.get('requestId','')))
    source=o.get('source')
    if source=='matchon':
        category=o.get('consultationType')
        if category not in TYPES or o.get('privacyConsent')!='동의': raise ValueError('consent/category')
        required=['name','phone','email','region']
        allowed=set(FIELDS)-{'businessName','role','product','timing','stage'}
        if category!='점포 · 상권 매칭': allowed-= {'보증금(만원)','월세(만원)','권리금(만원)','상가 상태','시설 및 집기'}
    elif source=='omogari':
        category=o.get('category')
        if category not in OMOS or o.get('consent') not in ('on','동의'): raise ValueError('consent/category')
        required=['name','phone']+({'restaurant':['businessName','region'],'b2b':['businessName','email','message'],'franchise':['region']}[category])
        allowed=set(required)|{'message'}|({'restaurant':{'product'},'b2b':{'role'},'franchise':{'timing','stage'}}[category])
    else: raise ValueError('source')
    data={}
    for field in allowed:
        value=o.get(field,'')
        if not isinstance(value,str) or len(value)>FIELDS[field]: raise ValueError('field')
        value=value.strip()
        if value:data[field]=value
    if any(not data.get(f) for f in required): raise ValueError('required')
    if not re.fullmatch(r'[+0-9() .-]{7,40}',data['phone']) or not 7<=len(re.sub(r'\D','',data['phone']))<=15: raise ValueError('phone')
    if data.get('email') and not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',data['email']): raise ValueError('email')
    return rid,source,category,data
def response(start,status,obj):
    body=json.dumps(obj,ensure_ascii=False).encode()
    start(status,[('Content-Type','application/json; charset=utf-8'),('Cache-Control','no-store'),('X-Content-Type-Options','nosniff'),('Content-Length',str(len(body)))])
    return [body]
def application(env,start):
    if env.get('PATH_INFO')!='/api/inquiries': return response(start,'404 Not Found',{'ok':False})
    if env.get('REQUEST_METHOD')!='POST': return response(start,'405 Method Not Allowed',{'ok':False})
    origin=os.environ.get('MATCHON_ORIGIN','')
    if os.environ.get('MATCHON_ENABLE_CAPTURE')!='yes' or not origin:
        return response(start,'503 Service Unavailable',{'ok':False,'message':'상담 접수 준비 중입니다.'})
    if env.get('HTTP_ORIGIN')!=origin or env.get('CONTENT_TYPE','').split(';')[0].strip().lower()!='application/json':
        return response(start,'403 Forbidden',{'ok':False})
    try:
        length=int(env.get('CONTENT_LENGTH') or 0)
        if not 0<length<=LIMIT:return response(start,'413 Payload Too Large',{'ok':False})
        o=json.loads(env['wsgi.input'].read(length))
        rid,source,category,data=validate(o)
    except (ValueError,TypeError,AttributeError,UnicodeError,KeyError):
        return response(start,'400 Bad Request',{'ok':False,'message':'필수 입력 및 동의 내용을 확인하세요.'})
    try:
        db,cipher,key=config()
        plain=json.dumps({'source':source,'category':category,'data':data},sort_keys=True,ensure_ascii=False).encode()
        digest=hmac.new(key,b'payload:'+plain,hashlib.sha256).hexdigest()
        client=hmac.new(key,b'client:'+env.get('REMOTE_ADDR','').encode(),hashlib.sha256).hexdigest()
        with connect(db) as c:
            c.execute('BEGIN IMMEDIATE')
            prev=c.execute('SELECT id,digest FROM leads WHERE request_id=?',(rid,)).fetchone()
            if prev:
                if not hmac.compare_digest(prev[1],digest):return response(start,'409 Conflict',{'ok':False})
                return response(start,'200 OK',{'ok':True,'id':prev[0]})
            cutoff=(datetime.now(timezone.utc)-timedelta(minutes=10)).isoformat()
            c.execute('DELETE FROM attempts WHERE created<?',(cutoff,))
            if c.execute('SELECT COUNT(*) FROM attempts WHERE client=?',(client,)).fetchone()[0]>=30:
                return response(start,'429 Too Many Requests',{'ok':False})
            c.execute('INSERT INTO attempts VALUES(?,?)',(client,now()))
            lead='M-'+uuid.uuid4().hex.upper()
            ts=now()
            c.execute('INSERT INTO leads VALUES(?,?,?,?,?,?,?,?,?)',(lead,rid,digest,ts,source,category,cipher.encrypt(plain),POLICY,'접수'))
            c.execute('INSERT INTO audit(lead_id,created,state) VALUES(?,?,?)',(lead,ts,'접수'))
        return response(start,'201 Created',{'ok':True,'id':lead})
    except (sqlite3.Error,ValueError,KeyError,RuntimeError,OSError):
        return response(start,'503 Service Unavailable',{'ok':False,'message':'접수 저장을 확인하지 못했습니다.'})
def cli():
    p=argparse.ArgumentParser()
    p.add_argument('command',choices=['list','show','status','purge','backup'])
    p.add_argument('lead',nargs='?');p.add_argument('state',nargs='?')
    a=p.parse_args()
    db,cipher,_=config()
    with connect(db) as c:
        if a.command=='list':
            for row in c.execute('SELECT id,created,source,category,state FROM leads ORDER BY created DESC LIMIT 500'): print(*row,sep='\t')
        elif a.command=='show':
            r=c.execute('SELECT encrypted FROM leads WHERE id=?',(a.lead,)).fetchone()
            if not r:raise SystemExit('Not found')
            print(cipher.decrypt(r[0]).decode())
        elif a.command=='status':
            r=c.execute('SELECT state FROM leads WHERE id=?',(a.lead,)).fetchone()
            if not r or a.state not in TRANSITIONS[r[0]]:raise SystemExit('Invalid transition')
            with c:
                c.execute('UPDATE leads SET state=? WHERE id=?',(a.state,a.lead))
                c.execute('INSERT INTO audit(lead_id,created,state) VALUES(?,?,?)',(a.lead,now(),a.state))
        elif a.command=='purge':
            cutoff=(datetime.now(timezone.utc)-timedelta(days=90)).isoformat()
            print('Purged',c.execute('DELETE FROM leads WHERE created<?',(cutoff,)).rowcount)
        else:
            target=Path(a.lead or '').resolve()
            if target==db or target.exists() or target.parent!=db.parent:raise SystemExit('Use new backup filename in private DB directory')
            with sqlite3.connect(target) as dest:c.backup(dest)
            os.chmod(target,0o600)
if __name__=='__main__':cli()
