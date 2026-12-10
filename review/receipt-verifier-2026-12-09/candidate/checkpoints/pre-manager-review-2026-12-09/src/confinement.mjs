import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EvidenceError } from './util.mjs';

export const EVIDENCE_ROOT = fileURLToPath(new URL('../evidence/', import.meta.url));

export function resolveEvidenceOutput(output) {
  if (typeof output !== 'string' || output.length === 0) throw new EvidenceError('FAIL', 'output path escapes evidence directory', 'confinement', 'CONFINEMENT');
  const root = path.resolve(EVIDENCE_ROOT);
  const resolved = path.resolve(output);
  const relative = path.relative(root, resolved);
  if (relative === '' || relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative)) {
    throw new EvidenceError('FAIL', 'output path escapes evidence directory', 'confinement', 'CONFINEMENT');
  }
  let cursor = path.dirname(resolved);
  while (cursor !== path.dirname(cursor)) {
    try {
      const real = path.resolve(requireRealpath(cursor));
      const rel = path.relative(root, real);
      if (rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) throw new EvidenceError('FAIL', 'output path escapes evidence directory', 'confinement', 'CONFINEMENT');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    if (cursor === root) break;
    cursor = path.dirname(cursor);
  }
  return resolved;
}

function requireRealpath(value) {
  // Kept behind a function so the path check remains injectable in principle and uses no write operations.
  return globalThis.process.getBuiltinModule('fs').realpathSync(value);
}
