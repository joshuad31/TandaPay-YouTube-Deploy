from pathlib import Path
import subprocess, json

ROOT = Path(__file__).resolve().parent
SSH = ['ssh.exe', '-p', '2222', '-i', r'C:\Users\joshu\.stepfun-sandbox\ssh\id_ed25519', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=10', 'sandbox@127.0.0.1', 'python3 -']
script = r'''
from pathlib import Path
import subprocess, json, os, hashlib, time
p = Path('/home/sandbox/workspaces/TandaPay YouTube Deploy')
env = dict(os.environ); env['PATH'] = '/home/sandbox/.foundry/bin:/home/sandbox/.local/bin:' + env.get('PATH', '')
def hashes():
 files = subprocess.check_output(['git', '--no-optional-locks', '-C', str(p), 'ls-files', '--cached', '--others', '--exclude-standard', '-z']).split(b'\0')
 return {f.decode(): hashlib.sha256((p/f.decode()).read_bytes()).hexdigest() for f in files if f and (p/f.decode()).is_file()}
before = hashes()
print(json.dumps({'label': 'before', 'hashes': before}), flush=True)
commands = [('focused', ['forge','test','--match-contract','ClaimCureAccountingTest']), ('forge',['forge','test']), ('forge-isolate',['forge','test','--isolate']), ('sizes',['forge','build','--sizes']), ('npm',['npm','test','--','--reporter=dot']), ('typecheck',['npm','run','typecheck']), ('web-build',['npm','run','build:web']), ('trace',['node_modules/.bin/vite-node','tools/spec-trace-check.ts','--self-test'])]
for label,args in commands:
 start=time.monotonic(); r=subprocess.run(args,cwd=p,env=env,capture_output=True)
 print(json.dumps({'label':label,'command':args,'exit':r.returncode,'seconds':time.monotonic()-start,'stdout':r.stdout.decode(errors='replace'),'stderr':r.stderr.decode(errors='replace')}),flush=True)
after=hashes()
print(json.dumps({'label':'after','sourceUnchanged':before==after,'hashes':after}),flush=True)
'''
process = subprocess.Popen(SSH, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
process.stdin.write(script.encode()); process.stdin.close()
results = {}
for raw in process.stdout:
 item = json.loads(raw); label = item['label']; results[label] = item
 (ROOT/'INDEPENDENT-CHECKS.json').write_text(json.dumps(results,indent=2)+'\n',encoding='utf-8')
 if 'stdout' in item:
  output=item['stdout']+item['stderr']; (ROOT/(label+'-independent.log')).write_text(output,encoding='utf-8')
  summary=[v for v in output.splitlines() if any(s in v for s in ['tests passed','Tests ','Test Files','Spec trace check PASS','built in','[FAIL:'])]
  print(json.dumps({'check':label,'exit':item['exit'],'seconds':round(item['seconds'],2),'summary':summary[-8:]}),flush=True)
 else: print(json.dumps({'check':label,'sourceFiles':len(item['hashes']),'sourceUnchanged':item.get('sourceUnchanged')}),flush=True)
err=process.stderr.read().decode(errors='replace'); code=process.wait()
if err: print(err)
raise SystemExit(code)
