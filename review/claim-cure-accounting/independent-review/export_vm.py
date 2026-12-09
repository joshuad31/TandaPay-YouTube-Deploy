from pathlib import Path
import subprocess, json, base64, hashlib

ROOT = Path(__file__).resolve().parent
SSH = ['ssh.exe', '-p', '2222', '-i', r'C:\Users\joshu\.stepfun-sandbox\ssh\id_ed25519', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=10', 'sandbox@127.0.0.1', 'python3 -']
script = r'''
from pathlib import Path
import subprocess, json, base64, hashlib
p = Path('/home/sandbox/workspaces/TandaPay YouTube Deploy')
def git(*args): return subprocess.check_output(['git', '--no-optional-locks', '-C', str(p), *args])
paths = {v.decode() for v in git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split(b'\0') if v}
for evidence in ['claim-cure-accounting', 'dai-compatibility']:
 paths.update(str(f.relative_to(p)) for f in (p/'review'/evidence).rglob('*') if f.is_file())
files = {}
for name in sorted(paths):
 f = p/name
 if f.is_file():
  assert not f.is_symlink()
  data = f.read_bytes()
  files[name] = {'sha256': hashlib.sha256(data).hexdigest(), 'bytes': len(data), 'base64': base64.b64encode(data).decode()}
instructions = {}
for directory in [Path('/'), Path('/home'), Path('/home/sandbox'), Path('/home/sandbox/workspaces')]:
 f = directory/'AGENTS.md'
 if f.is_file(): instructions[str(f)] = f.read_text()
for f in p.rglob('AGENTS.md'):
 if not any(v in f.parts for v in ['node_modules', '.git']): instructions[str(f)] = f.read_text()
print(json.dumps({'head': git('rev-parse', 'HEAD').decode().strip(), 'origin': git('remote', 'get-url', 'origin').decode().strip(), 'status': git('status', '--porcelain=v2', '--branch', '--untracked-files=all').decode(), 'instructions': instructions, 'files': files}))
'''
r = subprocess.run(SSH, input=script.encode(), capture_output=True)
if r.returncode:
 print(r.stderr.decode(errors='replace'))
 raise SystemExit(r.returncode)
x = json.loads(r.stdout)
(ROOT/'VM-EXPORT.json').write_text(json.dumps(x)+'\n', encoding='utf-8')
for name, item in x['files'].items():
 target = ROOT/'snapshot'/name
 assert target.resolve().is_relative_to((ROOT/'snapshot').resolve()) and '.git' not in Path(name).parts
 data = base64.b64decode(item['base64'])
 assert len(data) == item['bytes'] and hashlib.sha256(data).hexdigest() == item['sha256']
 target.parent.mkdir(parents=True, exist_ok=True)
 target.write_bytes(data)
print(json.dumps({'head': x['head'], 'origin': x['origin'], 'files': len(x['files']), 'contractHash': x['files']['contracts/TandaPay.sol']['sha256'], 'instructions': x['instructions']}, indent=2))
print((ROOT/'snapshot/review/claim-cure-accounting/COMPLETION.md').read_text(encoding='utf-8'))
