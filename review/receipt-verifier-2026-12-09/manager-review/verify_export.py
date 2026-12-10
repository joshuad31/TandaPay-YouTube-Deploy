from pathlib import Path
import hashlib,json,subprocess
ROOT=Path(__file__).resolve().parent
S=ROOT/'snapshot'
OLD=ROOT.parent/'StepFun-receipt-verifier-review-2026-12-09/snapshot'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(S/'COMPLETION.md')=='ac5e6d2cc05f5c8c500c30b827f8d100a395475fe380176540b9c1fd5bdbc27d'
assert sha(S/'evidence/SHA256SUMS')=='cf8a8cd3a1bf3072804cf2de8d3d684172763d8ff76ce33e1e224ea97cb79f6d'
entries=[]
for line in (S/'evidence/SHA256SUMS').read_text().splitlines():
 h,n=line.split(maxsplit=1);n=n.lstrip('*');p=(S/n).resolve()
 assert p.is_relative_to(S.resolve()) and sha(p)==h,n
 entries.append(n)
assert len(entries)==311
checkpoint=S/'checkpoints/pre-manager-review-2026-12-09'
oldfiles=[p for p in OLD.rglob('*') if p.is_file()]
for p in oldfiles:assert p.read_bytes()==(checkpoint/p.relative_to(OLD)).read_bytes(),str(p)
expectations={'EXPECTATIONS.json':'f40bbafaef55c0b282ed3e91552143d82787226e4c4814b81cb889dc9cca69e5','REVIEW-EXPECTATIONS.json':'4c9a0b9e236766d8f932fa163be7e8f4e3d2100ccc4c5d46ea7eadd0e7081600','MANAGER-REVIEW-EXPECTATIONS.json':'2f181b37b86c6c0815c66b78b73232ab90c83b2f357ab01448cf86ffd26e7898'}
for n,h in expectations.items():assert sha(S/'fixtures'/n)==h
assert (S/'evidence/protected-before-manager-review.json').read_bytes()==(S/'evidence/protected-after-manager-review.json').read_bytes()
assert (S/'evidence/protected-before.json').read_bytes()==(S/'evidence/protected-after.json').read_bytes()
changed=[str(p.relative_to(S/'src')) for p in (S/'src').glob('*.mjs') if sha(p)!=sha(checkpoint/'src'/p.name)]
syntax=[]
for p in [S/'verify-receipt.mjs',*sorted((S/'src').glob('*.mjs')),*sorted((S/'fixtures').glob('*.mjs'))]:
 r=subprocess.run(['node','--check',str(p)],capture_output=True);assert r.returncode==0,r.stderr
 syntax.append(str(p.relative_to(S)))
out={'exportFiles':len([p for p in S.rglob('*') if p.is_file()]),'checksumEntriesVerified':len(entries),'originalCheckpointFilesIdentical':len(oldfiles),'expectationSha256':expectations,'savedProtectedInventoriesByteIdentical':True,'changedSourceFiles':changed,'syntaxModulesPassed':len(syntax),'sourceHashes':{str(p.relative_to(S)):sha(p) for p in [S/'verify-receipt.mjs',*sorted((S/'src').glob('*.mjs'))]}}
(ROOT/'EXPORT-VERIFICATION.json').write_text(json.dumps(out,indent=2)+'\n')
print(json.dumps(out,indent=2))
