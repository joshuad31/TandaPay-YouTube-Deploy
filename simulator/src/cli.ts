import { readFileSync, writeFileSync } from 'node:fs';
import { historicalPresets, previewCommunity, runPreset, runScenario, sweepConscientiousDefection } from './index';
import type { Scenario } from './engine';

function arg(name: string, fallback?: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}
function usage(): never {
  console.log(`TP-P0.3 simulator CLI\n\n  preset T03|T05|T06|T08|T10|T11|T12|T13 [--out file.json]\n  sweep --members 22 --cr 2200 [--sizes 7,7,4,4] [--start 0] [--end 40] [--step 1] [--full]\n  preview --members 22 --cr 2200 [--sizes 7,7,4,4]\n  scenario path/to/scenario.json\n\nRun with: npm exec vite-node simulator/src/cli.ts -- <command>\nAll money is emitted as decimal strings; no JSON bigint conversion is used.`);
  process.exit(0);
}
function emit(value: unknown, out?: string): void {
  const json = JSON.stringify(value, null, 2);
  if (out) writeFileSync(out, json + '\n');
  else console.log(json);
}

const command = process.argv[2];
if (!command || command === '--help' || command === 'help') usage();
if (command === 'preset') {
  const id = process.argv[3]?.toUpperCase();
  if (!id || !historicalPresets[id]) usage();
  emit(runPreset(id), arg('out'));
} else if (command === 'sweep') {
  const members = Number(arg('members', '22')), cr = arg('cr');
  if (!cr) usage();
  const sizes = arg('sizes')?.split(',').map(Number);
  const report = sweepConscientiousDefection({ memberCount: members, cr, subgroupSizes: sizes, startPercent: Number(arg('start', '0')), endPercent: Number(arg('end', '40')), stepPercent: Number(arg('step', '1')) });
  emit(process.argv.includes('--full') ? report : { ...report, rows: report.rows.map(({ result: _result, ...row }) => row) }, arg('out'));
} else if (command === 'preview') {
  const members = Number(arg('members', '22')), cr = arg('cr');
  if (!cr) usage();
  emit(previewCommunity({ memberCount: members, cr, subgroupSizes: arg('sizes')?.split(',').map(Number) }), arg('out'));
} else if (command === 'scenario') {
  const path = process.argv[3]; if (!path) usage();
  const scenario = JSON.parse(readFileSync(path, 'utf8')) as Scenario;
  emit(runScenario(scenario), arg('out'));
} else usage();
