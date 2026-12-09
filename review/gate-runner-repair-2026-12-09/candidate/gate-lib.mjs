// Pure parsing and structural evidence validation for the isolated candidate.
export const RUNTIME_LIMIT = 24576, INITCODE_LIMIT = 49152, GAS_LIMIT = 4_000_000;
export function parseForgeLog(text, inventory) {
  const statuses = new Map(), suites = new Map(), errors = [];
  let suite = null, expectedInSuite = null, complete = false, finalCounts = null;
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; ++i) {
    const line = lines[i];
    if (line.length > 1024 * 1024) { errors.push('overlong output line'); continue; }
    const ran = line.match(/^Ran (\d+) tests? for [^:]+:(\w+)/);
    if (ran) {
      if (suite && suites.get(suite)?.size !== expectedInSuite) errors.push(`incomplete suite ${suite}`);
      suite = ran[2]; expectedInSuite = Number(ran[1]);
      if (suites.has(suite)) errors.push(`duplicate suite ${suite}`);
      suites.set(suite, new Map()); continue;
    }
    if (suite) {
      const pass = line.match(/^\[PASS\] (\w+)\(/);
      if (pass) { const id = `${suite}::${pass[1]}`; if (statuses.has(id)) errors.push(`duplicate result ${id}`); statuses.set(id, 'Success'); suites.get(suite).set(id, 'Success'); continue; }
      if (/^\[FAIL/.test(line)) {
        let name = line.match(/\] (\w+)\([^)]*\) \(/)?.[1];
        for (let j = i + 1; !name && j < lines.length && j < i + 400; ++j) {
          if (/^(\[PASS|\[FAIL|Suite result|Ran \d+ test)/.test(lines[j])) break;
          name = lines[j].match(/^\s*(\w+)\(\) \(runs:/)?.[1];
        }
        if (!name) { errors.push(`unparsed failure in ${suite}`); continue; }
        const id = `${suite}::${name}`; if (statuses.has(id)) errors.push(`duplicate conflicting result ${id}`);
        statuses.set(id, 'Failure'); suites.get(suite).set(id, 'Failure'); continue;
      }
      if (/^Suite result/.test(line)) {
        if (suites.get(suite)?.size !== expectedInSuite) errors.push(`suite count mismatch ${suite}`);
        suite = null; expectedInSuite = null; continue;
      }
    }
    const total = line.match(/^Ran (\d+) test suites?[^\n]*: (\d+) tests passed, (\d+) failed, (\d+) skipped/);
    if (total) { finalCounts = { suites: +total[1], passed: +total[2], failed: +total[3], skipped: +total[4] }; complete = true; }
    if (/Compiler run failed|error\[E\d+\]|Error: Compiler|Solc failed/.test(line)) errors.push('compiler or build error');
  }
  if (suite) errors.push(`unterminated suite ${suite}`);
  if (!complete) errors.push('incomplete output: final summary missing');
  const expected = new Set(inventory);
  for (const id of expected) if (!statuses.has(id)) errors.push(`missing invariant/test result ${id}`);
  for (const id of statuses.keys()) if (!expected.has(id)) errors.push(`unexpected test result ${id}`);
  const values = [...statuses.values()];
  if (finalCounts) {
    if (finalCounts.passed !== values.filter((v) => v === 'Success').length) errors.push('final passed count mismatch');
    if (finalCounts.failed !== values.filter((v) => v === 'Failure').length) errors.push('final failed count mismatch');
    if (finalCounts.skipped !== 0) errors.push('skipped tests are not permitted');
    if (finalCounts.suites !== suites.size) errors.push('final suite count mismatch');
  }
  return { complete, statuses, errors: [...new Set(errors)], finalCounts };
}
export function gateOrder(manifest) { return Object.keys(manifest.gates || {}); }
export function requiredChecks(manifest, gate, accepted, baseline, mode) {
  if (!manifest.gates?.[gate]) throw new Error(`unknown gate ${gate}`);
  if (!['plain', 'isolated'].includes(mode)) throw new Error(`invalid execution mode ${mode}`);
  const required = new Set();
  for (const g of gateOrder(manifest)) { for (const c of manifest.gates[g].mustPass || []) required.add(c); if (g === gate) break; }
  for (const evidence of [baseline, accepted]) {
    if (!evidence) continue;
    const greens = evidence.modes?.[mode]?.greens;
    if (!Array.isArray(greens) || greens.some((c) => typeof c !== 'string')) throw new Error(`baseline mode evidence incomplete: ${mode}`);
    for (const c of greens) required.add(c);
  }
  return required;
}
export function validateBaselineSchema(baseline, gate, manifest) {
  if (!baseline?.managerBaseline || baseline.status !== 'ACCEPTED' || baseline.gate !== 'gate-0' || baseline.stage !== 'gate-0') throw new Error('incomplete manager baseline provenance');
  if (!baseline.campaignId || !baseline.sourceIdentity?.treeSha256 || !baseline.sourceIdentity?.contractSha256) throw new Error('incomplete manager baseline identity');
  if (!baseline.modes?.plain || !baseline.modes?.isolated) throw new Error('baseline mode evidence incomplete');
  if (!baseline.compatibility) throw new Error('incomplete baseline compatibility');
  const order = gateOrder(manifest), index = order.indexOf(gate);
  if (index < 0) throw new Error(`unknown gate ${gate}`);
  return order[Math.max(0, index - 1)];
}
export function validateAcceptedSchema(accepted, priorGate) {
  if (!accepted?.accepted || accepted.status !== 'ACCEPTED') throw new Error('prior accepted result is not accepted');
  if (!accepted.campaignId || !accepted.sourceIdentity?.treeSha256 || !accepted.sourceIdentity?.contractSha256) throw new Error('incomplete prior accepted identity');
  if (!accepted.modes?.plain || !accepted.modes?.isolated) throw new Error('baseline mode evidence incomplete');
  if (accepted.gate !== priorGate || accepted.stage !== priorGate) throw new Error('prior accepted result stage mismatch');
  if (!accepted.compatibility) throw new Error('incomplete prior accepted compatibility');
}
export function classifyFailure(manifest, gate, id, required) {
  if (required.has(id)) return 'required failure';
  const layer = manifest.assignedLayer?.[id]; if (!layer) return 'unassigned failure';
  const order = gateOrder(manifest);
  if (order.indexOf(layer) > order.indexOf(gate)) return 'permitted later-layer red';
  const deferred = (manifest.deferredFailures || []).find((d) => d.test === id && (!d.throughGate || order.indexOf(d.throughGate) >= order.indexOf(gate)));
  return deferred?.reason ? 'permitted explicit deferred failure' : 'current-layer failure without explicit deferral';
}
export function validateSizes(value, policy, identity) {
  if (!value) return { status: 'INCOMPLETE', errors: ['size evidence missing'] };
  const errors = [];
  if (value.sourceTreeSha256 !== identity.treeSha256 || value.contractSha256 !== identity.contractSha256 || value.buildId !== policy.buildId) errors.push('size build/source identity mismatch');
  const names = new Set(); let runtime = 0, initcode = 0;
  for (const a of value.artifacts || []) {
    if (names.has(a.name)) errors.push(`duplicate size artifact ${a.name}`); names.add(a.name);
    if (!Number.isSafeInteger(a.runtimeBytes) || !Number.isSafeInteger(a.initcodeBytes)) errors.push(`invalid size numbers ${a.name}`);
    if (a.runtimeBytes > RUNTIME_LIMIT) errors.push(`runtime limit exceeded ${a.name}`);
    if (a.initcodeBytes > INITCODE_LIMIT) errors.push(`initcode limit exceeded ${a.name}`);
    runtime = Math.max(runtime, a.runtimeBytes || 0); initcode = Math.max(initcode, a.initcodeBytes || 0);
  }
  for (const name of policy.requiredArtifacts || []) if (!names.has(name)) errors.push(`required artifact missing ${name}`);
  return { status: errors.length ? 'FAIL' : 'PASS', errors, maxRuntimeBytes: runtime, maxInitcodeBytes: initcode };
}
export function validateReceipts(value, policy, identity) {
  if (!value) return { status: 'INCOMPLETE', errors: ['receipt evidence missing'] };
  const errors = [];
  if (Number(value.chainId) !== Number(policy.chainId)) errors.push('chain identity mismatch');
  if (value.buildId !== policy.buildId || value.sourceTreeSha256 !== identity.treeSha256 || value.contractSha256 !== identity.contractSha256) errors.push('build or source identity mismatch');
  if (Number(value.tokenDecimals) !== 18) errors.push('token profile is not DAI18');
  const configs = new Map();
  for (const c of value.configurations || []) {
    if (configs.has(c.label)) errors.push(`duplicate configuration ${c.label}`); configs.set(c.label, c);
    const expected = (policy.configurations || []).find((p) => p.label === c.label);
    if (!expected) { errors.push(`unexpected configuration ${c.label}`); continue; }
    if (c.members !== expected.members || c.groups !== expected.groups) errors.push(`configuration shape mismatch ${c.label}`);
    const hashes = new Set();
    for (const r of c.receipts || []) {
      if (!r.hash || !Number.isSafeInteger(r.blockNumber)) { errors.push(`unmined transaction ${r.label}`); continue; }
      if (hashes.has(r.hash)) errors.push(`duplicate transaction ${r.hash}`); hashes.add(r.hash);
      if (r.status !== 'success') errors.push(`transaction not successful ${r.label}`);
      if (!Number.isSafeInteger(r.gasLimit) || r.gasLimit > GAS_LIMIT) errors.push(`submitted gas limit exceeds 4000000 ${r.label}`);
      if (!Number.isSafeInteger(r.gasUsed) || !Number.isSafeInteger(r.gasLimit) || r.gasUsed > r.gasLimit) errors.push(`gas used exceeds submitted limit ${r.label}`);
    }
    const labels = new Set((c.receipts || []).map((r) => r.label));
    for (const workflow of expected.workflows || []) {
      const actual = (c.workflows || []).find((w) => w.name === workflow.name);
      if (!actual) { errors.push(`required workflow missing ${workflow.name}`); continue; }
      for (const op of workflow.operations || []) if (!labels.has(op)) errors.push(`required operation missing ${op}`);
      for (const assertion of workflow.walletCompletion || []) {
        const entry = actual.walletCompletion?.[assertion.key];
        if (!entry || entry.actual !== assertion.expected) errors.push(`wallet completion assertion missing/mismatched ${assertion.key}`);
      }
      for (const assertion of workflow.stateAssertions || []) if (actual.stateAssertions?.[assertion.key] !== assertion.expected) errors.push(`state assertion missing/mismatched ${assertion.key}`);
    }
  }
  for (const expected of policy.configurations || []) if (!configs.has(expected.label)) errors.push(`required configuration missing ${expected.label}`);
  if (!errors.length && !(value.configurations || []).length) errors.push('receipt file has no configurations');
  const status = errors.some((e) => /unmined|missing/.test(e)) ? 'INCOMPLETE' : 'FAIL';
  return { status: errors.length ? status : 'PASS', errors, independentRpcVerification: false, structuralValidationOnly: true };
}

