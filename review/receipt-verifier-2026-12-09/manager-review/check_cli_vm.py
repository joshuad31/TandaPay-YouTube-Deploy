from pathlib import Path
import subprocess,json
ROOT=Path(__file__).resolve().parent
script=r'''
from pathlib import Path
import subprocess,hashlib,json
d=Path('/home/sandbox/workspaces/TandaPay Stepfun Architecture/Receipt-Verifier-2026-12-09/manager-repaired-review-2026-12-09')
node='/home/sandbox/.local/bin/node';out=d/'evidence/manager-cli-guard/result.json'
assert not out.parent.exists()
policy=d/'examples/SYNTHETIC-POLICY.json';report=d/'examples/SYNTHETIC-REPORT.json'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
before={str(p):sha(p) for p in [policy,report]}
args=[node,str(d/'verify-receipt.mjs'),'--policy',str(policy),'--policy-sha256',sha(policy),'--report',str(report),'--rpc-url','https://example.invalid','--out',str(out)]
r=subprocess.run(args,capture_output=True,timeout=10)
first=json.loads(r.stdout);assert r.returncode==1 and first['status']=='FAIL' and 'literal loopback' in first['reason']
outputs={str(p):sha(p) for p in out.parent.glob('*')}
r2=subprocess.run(args,capture_output=True,timeout=10)
second=json.loads(r2.stdout);assert r2.returncode==1 and 'refusing to overwrite' in second['reason']
assert outputs=={str(p):sha(p) for p in out.parent.glob('*')}
assert before=={str(p):sha(p) for p in [policy,report]}
guard=r"""
import { RpcClient } from './src/rpc.mjs';
let calls=0;
const client=new RpcClient({url:'http://127.0.0.1:8545',transport:async()=>{calls++;throw new Error('Unexpected transport');}});
const errors=[];
for(const method of ['eth_sendRawTransaction','eth_sendTransaction','eth_sign']){
 try{await client.request(method,[]);throw new Error('Unexpected acceptance');}
 catch(error){if(error.code!=='METHOD_NOT_ALLOWED')throw error;errors.push({method,code:error.code});}
}
if(calls!==0)throw new Error('Mutating method reached transport');
console.log(JSON.stringify({transportCalls:calls,errors}));
"""
g=subprocess.run([node,'--input-type=module','-e',guard],cwd=d,capture_output=True,timeout=10)
assert g.returncode==0,g.stderr
print(json.dumps({'nonloopback':first,'noOverwrite':second,'outputHashesPreserved':outputs,'inputHashesPreserved':True,'mutatingMethodGuard':json.loads(g.stdout),'log':(r.stdout+r.stderr+r2.stdout+r2.stderr).decode()}))
'''
ssh=['ssh.exe','-p','2222','-i',r'C:\Users\joshu\.stepfun-sandbox\ssh\id_ed25519','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ConnectTimeout=10','sandbox@127.0.0.1','python3 -']
r=subprocess.run(ssh,input=script.encode(),capture_output=True)
if r.returncode:print(r.stderr.decode(errors='replace'));raise SystemExit(r.returncode)
x=json.loads(r.stdout)
(ROOT/'CLI-GUARDS-INDEPENDENT.json').write_text(json.dumps(x,indent=2)+'\n')
print(json.dumps({k:v for k,v in x.items() if k!='log'},indent=2))
