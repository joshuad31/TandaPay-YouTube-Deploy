from pathlib import Path
import subprocess,base64,json
ROOT=Path(__file__).resolve().parent
payload={n:base64.b64encode((ROOT/n).read_text().replace("'./snapshot/","'./").encode()).decode() for n in ['independent-probes.mjs','http-roundtrip-probes.mjs']}
script=r'''
from pathlib import Path
import subprocess,base64,json,hashlib
dest=Path('/home/sandbox/workspaces/TandaPay Stepfun Architecture/Receipt-Verifier-2026-12-09/manager-repaired-review-2026-12-09')
source=dest.parent/'work'
def inventory():return {str(f.relative_to(source)):hashlib.sha256(f.read_bytes()).hexdigest() for f in source.rglob('*') if f.is_file()}
before=inventory();artifacts={}
for name,encoded in PAYLOAD.items():
 p=dest/name;data=base64.b64decode(encoded)
 assert not p.exists() and not p.is_symlink()
 p.write_bytes(data)
 r=subprocess.run(['/home/sandbox/.local/bin/node',str(p)],capture_output=True,timeout=20)
 assert r.returncode==0,r.stderr+r.stdout
 artifacts[name+'.log']=base64.b64encode(r.stdout+r.stderr).decode()
assert before==inventory()
for name in ['INDEPENDENT-PROBES.json','HTTP-ROUNDTRIP-RESULTS.json']:
 artifacts['VM-'+name]=base64.b64encode((dest/name).read_bytes()).decode()
print(json.dumps({'artifacts':artifacts,'originalWorkUnchanged':True}))
'''.replace('PAYLOAD',repr(payload))
ssh=['ssh.exe','-p','2222','-i',r'C:\Users\joshu\.stepfun-sandbox\ssh\id_ed25519','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ConnectTimeout=10','sandbox@127.0.0.1','python3 -']
r=subprocess.run(ssh,input=script.encode(),capture_output=True)
if r.returncode:print(r.stderr.decode(errors='replace'));raise SystemExit(r.returncode)
x=json.loads(r.stdout)
for name,b in x['artifacts'].items():(ROOT/name).write_bytes(base64.b64decode(b))
print(json.dumps({name:[{'id':o.get('id',o.get('mode')),'passed':o['passed']} for o in json.loads(base64.b64decode(b)).get('findings',json.loads(base64.b64decode(b)).get('outcomes',[]))] for name,b in x['artifacts'].items() if name.endswith('.json')},indent=2))
