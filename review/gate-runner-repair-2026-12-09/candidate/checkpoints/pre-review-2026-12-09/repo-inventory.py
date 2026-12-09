#!/usr/bin/env python3
"""Read-only repository inventory; writes only to the supplied output path."""
import hashlib, json, os, subprocess, sys
from pathlib import Path

repo = Path(sys.argv[1]).resolve()
out = Path(sys.argv[2]).resolve()
if out == repo or repo in out.parents:
    raise SystemExit('inventory output must be outside the inspected repository')
def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()
def git(*args):
    return subprocess.check_output(['git', *args], cwd=repo, text=True).strip()
files = sorted(set(git('ls-files', '-co', '--exclude-standard').splitlines()))
records = [{'path': p, 'bytes': (repo / p).stat().st_size, 'sha256': sha(repo / p)} for p in files if (repo / p).is_file()]
cache = repo / 'cache' / 'invariant'
cache_files = sorted(str(p.relative_to(repo)) for p in cache.rglob('*') if p.is_file()) if cache.exists() else []
data = {
    'repo': str(repo), 'head': git('rev-parse', 'HEAD'),
    'status': git('status', '--short', '--branch'),
    'files': records,
    'treeSha256': hashlib.sha256(json.dumps(records, sort_keys=True, separators=(',', ':')).encode()).hexdigest(),
    'contractSha256': sha(repo / 'contracts' / 'TandaPay.sol'),
    'cacheInvariant': [{'path': p, 'bytes': (repo / p).stat().st_size, 'sha256': sha(repo / p)} for p in cache_files],
}
out.write_text(json.dumps(data, indent=2) + '\n')
print(json.dumps({'output': str(out), 'head': data['head'], 'files': len(records), 'treeSha256': data['treeSha256'], 'contractSha256': data['contractSha256'], 'cacheInvariantFiles': len(cache_files)}))
