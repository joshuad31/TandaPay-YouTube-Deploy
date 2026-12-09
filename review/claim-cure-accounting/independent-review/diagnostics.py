from pathlib import Path
import subprocess, json, hashlib

ROOT=Path(__file__).resolve().parent
SSH=['ssh.exe','-p','2222','-i',r'C:\Users\joshu\.stepfun-sandbox\ssh\id_ed25519','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ConnectTimeout=10','sandbox@127.0.0.1','python3 -']
script=r'''
from pathlib import Path
import subprocess,json,os,hashlib
p=Path('/home/sandbox/workspaces/TandaPay YouTube Deploy')
env=dict(os.environ);env['PATH']='/home/sandbox/.foundry/bin:/home/sandbox/.local/bin:'+env.get('PATH','')
args=['forge','test','--match-test','testDuplicateAndRevertedDefectionsDoNotResetTheOnlyStage3Job|testFractureCohortPaysAtCkPlus3AndRecoveryFlushesAll','-vvvv']
r=subprocess.run(args,cwd=p,env=env,capture_output=True)
artifacts={}
for f in (p/'out/TandaPay.sol').glob('*.json'):
 x=json.loads(f.read_text());metadata=x.get('metadata',{});metadata=json.loads(metadata) if isinstance(metadata,str) else metadata
 artifacts[f.stem]={'runtimeBytes':len(x['deployedBytecode']['object'].removeprefix('0x'))//2,'initcodeBytes':len(x['bytecode']['object'].removeprefix('0x'))//2,'abi':x.get('abi'),'metadata':metadata}
print(json.dumps({'command':args,'exit':r.returncode,'stdout':r.stdout.decode(errors='replace'),'stderr':r.stderr.decode(errors='replace'),'artifacts':artifacts,'contractHash':hashlib.sha256((p/'contracts/TandaPay.sol').read_bytes()).hexdigest()}))
'''
r=subprocess.run(SSH,input=script.encode(),capture_output=True)
if r.returncode: print(r.stderr.decode(errors='replace'));raise SystemExit(r.returncode)
x=json.loads(r.stdout);(ROOT/'DIAGNOSTICS.json').write_text(json.dumps(x,indent=2)+'\n',encoding='utf-8');(ROOT/'two-failures-trace.log').write_text(x['stdout']+x['stderr'],encoding='utf-8')
print(json.dumps({'exit':x['exit'],'contractHash':x['contractHash'],'traceBytes':len(x['stdout']),'sizes':{k:{'runtime':v['runtimeBytes'],'initcode':v['initcodeBytes']} for k,v in x['artifacts'].items()}},indent=2))
