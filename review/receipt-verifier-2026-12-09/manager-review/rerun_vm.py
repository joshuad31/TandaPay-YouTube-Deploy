from pathlib import Path
import subprocess,json,base64
ROOT=Path(__file__).resolve().parent
expected={n:v['sha256'] for n,v in json.loads((ROOT/'EXPORT-MANIFEST.json').read_text()).items()}
script=r'''
from pathlib import Path
import json,hashlib,subprocess,shutil,os,base64,re
task=Path('/home/sandbox/workspaces/TandaPay Stepfun Architecture/Receipt-Verifier-2026-12-09')
repo=Path('/home/sandbox/workspaces/TandaPay YouTube Deploy')
previous=task.parent/'Gate-Runner-Repair-2026-12-09'
source=task/'work';dest=task/'manager-repaired-review-2026-12-09'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def git(*args):return subprocess.check_output(['git','--no-optional-locks','-C',str(repo),*args]).decode()
def inventory():
 return {'head':git('rev-parse','HEAD').strip(),'status':git('status','--porcelain=v2','--branch','--untracked-files=all'),'protocol':{n:sha(repo/n) for n in git('ls-files','--cached','--others','--exclude-standard','-z').split('\0') if n and (repo/n).is_file()},'work':{str(f.relative_to(source)):sha(f) for f in source.rglob('*') if f.is_file()},'previous':{str(f.relative_to(previous)):sha(f) for f in previous.rglob('*') if f.is_file()},'originalManagerReview':{str(f.relative_to(task/'manager-review-2026-12-09')):sha(f) for f in (task/'manager-review-2026-12-09').rglob('*') if f.is_file()}}
before=inventory();assert before['work']==EXPECTED,'Candidate changed since export'
assert not dest.exists(),'Preserve prior manager evidence'
dest.mkdir()
for fromRoot,toRoot in [(source,dest),(source/'checkpoints/pre-manager-review-2026-12-09',dest/'checkpoints/pre-manager-review-2026-12-09')]:
 toRoot.mkdir(parents=True,exist_ok=True)
 for name in ['src','fixtures','examples']:shutil.copytree(fromRoot/name,toRoot/name)
 shutil.copy2(fromRoot/'verify-receipt.mjs',toRoot/'verify-receipt.mjs')
node='/home/sandbox/.local/bin/node'
for file in ['EXPECTATIONS.json','REVIEW-EXPECTATIONS.json','MANAGER-REVIEW-EXPECTATIONS.json']:
 for c in json.loads((dest/'fixtures'/file).read_text())['cases']:
  assert re.fullmatch('[a-z0-9-]+',c['id'])
  for label in ['before','after']:
   target=(dest/'evidence'/('manager-review-fixtures-'+label)/c['id']).resolve()
   assert target.is_relative_to(dest.resolve())
assert (dest/'evidence/confinement-link').resolve().is_relative_to(dest.resolve())
out={};artifacts={}
for label,review,manager,old in [('original',False,False,False),('review',True,False,False),('manager-before',False,True,True),('manager-after',False,True,False)]:
 env=dict(os.environ)
 for k in ['REVIEW','RUN_LABEL','CANDIDATE_ROOT']:env.pop(k,None)
 if review:env['REVIEW']='1'
 if old:env.update({'RUN_LABEL':'before','CANDIDATE_ROOT':str(dest/'checkpoints/pre-manager-review-2026-12-09')})
 harness=dest/'fixtures'/('run-manager-review-fixtures.mjs' if manager else 'run-fixtures.mjs')
 r=subprocess.run([node,str(harness)],env=env,capture_output=True,timeout=60)
 artifacts[label+'-vm.log']=base64.b64encode(r.stdout+r.stderr).decode()
 result=dest/'evidence'/('manager-review-fixture-verdicts-'+('before' if old else 'after')+'.json' if manager else 'review-fixture-verdicts.json' if review else 'fixture-verdicts.json')
 assert result.exists(),r.stderr
 x=json.loads(result.read_text());out[label]={'exit':r.returncode,'passed':x['passed'],'failed':x['failed'],'expectationSha256':x['expectationSha256']}
 artifacts[label+'-vm-verdicts.json']=base64.b64encode(result.read_bytes()).decode()
after=inventory();assert before==after,'Protected files changed during review'
assert (out['original']['passed'],out['review']['passed'],out['manager-before']['passed'],out['manager-before']['failed'],out['manager-after']['passed'],out['manager-after']['failed'])==(38,18,13,8,21,0)
out.update({'nodeVersion':subprocess.check_output([node,'--version']).decode().strip(),'protocolAndExistingWorkUnchanged':True,'head':before['head'],'protocolFiles':len(before['protocol']),'candidateFiles':len(before['work']),'previousTaskFiles':len(before['previous']),'managerRunDirectory':str(dest)})
print(json.dumps({'summary':out,'artifacts':artifacts,'protectedBefore':before,'protectedAfter':after}))
'''.replace('EXPECTED',repr(expected))
ssh=['ssh.exe','-p','2222','-i',r'C:\Users\joshu\.stepfun-sandbox\ssh\id_ed25519','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ConnectTimeout=10','sandbox@127.0.0.1','python3 -']
r=subprocess.run(ssh,input=script.encode(),capture_output=True)
if r.returncode:print(r.stderr.decode(errors='replace'));raise SystemExit(r.returncode)
x=json.loads(r.stdout)
for name,b in x.pop('artifacts').items():(ROOT/name).write_bytes(base64.b64decode(b))
(ROOT/'VM-INDEPENDENT-RESULTS.json').write_text(json.dumps(x,indent=2)+'\n')
print(json.dumps(x['summary'],indent=2))
