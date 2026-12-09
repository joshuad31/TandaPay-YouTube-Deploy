from pathlib import Path
import subprocess,json

ROOT=Path(__file__).resolve().parent
SSH=['ssh.exe','-p','2222','-i',r'C:\Users\joshu\.stepfun-sandbox\ssh\id_ed25519','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','ConnectTimeout=10','sandbox@127.0.0.1','python3 -']
script=r'''
from pathlib import Path
import subprocess,json,os,socket,time,urllib.request,hashlib
p=Path('/home/sandbox/workspaces/TandaPay YouTube Deploy')
with socket.socket() as sock:
 sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
rpc=f'http://127.0.0.1:{port}'
env=dict(os.environ);env['PATH']='/home/sandbox/.foundry/bin:/home/sandbox/.local/bin:'+env.get('PATH','')
env.update(RPC_URL=rpc,SIZES='44',SCENARIOS='claimcure',ADVANCE_STEPS='1')
source=(p/'tools/gas-workload-receipts.mjs').read_text()
probe=r"""
  const probeSnapshot = await snapshot();
  const beforeTermination = { award: await read('claimantAward', [periodId, 1]), accounting: await read('accounting'), period: await read('periodInfo', [periodId]) };
  await setTime(current.calendar[3].start); noteAdvance(await drain('independent:unpaid-next-month-termination'));
  const afterTermination = { baseState: await read('baseState'), award: await read('claimantAward', [periodId, 1]), accounting: await read('accounting'), period: await read('periodInfo', [periodId]) };
  let simulatedPayout;
  try { await publicClient.simulateContract({ address: current.community, abi: tandaPayAbi, functionName: 'claimPayout', args: [periodId], account: accounts[0] }); simulatedPayout = 'success'; }
  catch (error) { simulatedPayout = String(error); }
  console.error('TERMINATION_PROBE:' + JSON.stringify({ beforeTermination, afterTermination, simulatedPayout }, (_, v) => typeof v === 'bigint' ? String(v) : v));
  await revertSnapshot(probeSnapshot);
"""
anchor="  const claimantWalletBefore = await tokenBalance(accounts[0].address);"
assert source.count(anchor)>=1
source=source.replace(anchor,probe+'\n'+anchor,1)
save="  writeFileSync(output, JSON.stringify(report, null, 2) + '\\n');"
assert save in source
source=source.replace(save,"  console.log('REVIEW_RECEIPTS:' + JSON.stringify(report));")
anvil=subprocess.Popen(['anvil','--silent','--host','127.0.0.1','--port',str(port),'--chain-id','31337','--accounts','80','--timestamp','1700000000','--gas-limit','30000000'],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
try:
 for attempt in range(100):
  try:
   request=urllib.request.Request(rpc,data=b'{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}',headers={'Content-Type':'application/json'})
   with urllib.request.urlopen(request,timeout=1) as response:
    assert json.loads(response.read())['result']=='0x7a69'
   break
  except Exception:
   if anvil.poll() is not None: raise RuntimeError(anvil.stderr.read().decode())
   time.sleep(0.05)
 else: raise RuntimeError('Disposable Anvil did not start')
 r=subprocess.run(['node','--input-type=module','-'],input=source.encode(),cwd=p,env=env,capture_output=True)
 print(json.dumps({'exit':r.returncode,'stdout':r.stdout.decode(errors='replace'),'stderr':r.stderr.decode(errors='replace'),'contractHash':hashlib.sha256((p/'contracts/TandaPay.sol').read_bytes()).hexdigest(),'rpc':rpc}))
finally:
 anvil.terminate()
 try: anvil.wait(timeout=5)
 except subprocess.TimeoutExpired: anvil.kill();anvil.wait()
'''
r=subprocess.run(SSH,input=script.encode(),capture_output=True)
if r.returncode: print(r.stderr.decode(errors='replace'));raise SystemExit(r.returncode)
x=json.loads(r.stdout);(ROOT/'TERMINATION-PROBE.json').write_text(json.dumps(x,indent=2)+'\n',encoding='utf-8');(ROOT/'termination-probe.log').write_text(x['stderr'],encoding='utf-8')
for line in x['stdout'].splitlines():
 if line.startswith('REVIEW_RECEIPTS:'): (ROOT/'independent-44-receipts-with-termination-probe.json').write_text(json.dumps(json.loads(line.split(':',1)[1]),indent=2)+'\n',encoding='utf-8')
print(json.dumps({'exit':x['exit'],'contractHash':x['contractHash'],'stderr':x['stderr']},indent=2))
