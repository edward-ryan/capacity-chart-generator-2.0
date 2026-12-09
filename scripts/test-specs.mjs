// Checks chart specs without a browser:
// - public/spec/examples/*.json and docs/ai/tests/ok-*.json must open (validator) and match the JSON Schema
// - docs/ai/tests/bad-*.json must be refused, with a reason
// - the full example in the Claude skill must open
// Run: npm run test:specs
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'specs-')), 'spec.mjs');
await build({ entryPoints: [path.join(root, 'lib/spec/index.ts')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const { validateSpec } = await import(pathToFileURL(out).href);

const schema = JSON.parse(fs.readFileSync(path.join(root, 'public/spec/capacity-chart-v1.schema.json'), 'utf8'));
const schemaCheck = new Ajv2020({ allErrors: true, strict: true, allowUnionTypes: true }).compile(schema);

let failed = 0;
const fail = (name, why) => { failed++; console.log(`✗ ${name}: ${why}`); };
const pass = (name, note = '') => console.log(`✓ ${name}${note}`);

const files = [
  ...fs.readdirSync(path.join(root, 'public/spec/examples')).map(f => ['examples/' + f, path.join(root, 'public/spec/examples', f), 'ok', true]),
  ...fs.readdirSync(path.join(root, 'docs/ai/tests')).map(f => ['ai-tests/' + f, path.join(root, 'docs/ai/tests', f), f.startsWith('bad-') ? 'bad' : 'ok', !f.includes('messy')]),
];
for (const [name, file, expect, strict] of files) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const r = validateSpec(raw);
  if (expect === 'ok') {
    if (!r.settings) { fail(name, r.errors.map(e => e.message).join(' | ')); continue; }
    if (strict && !schemaCheck(raw)) { fail(name, 'schema: ' + JSON.stringify(schemaCheck.errors)); continue; }
    if (!schemaCheck(JSON.parse(JSON.stringify(r.spec)))) { fail(name, 'cleaned spec fails schema: ' + JSON.stringify(schemaCheck.errors)); continue; }
    pass(name, r.warnings.length ? `  (${r.warnings.length} note${r.warnings.length > 1 ? 's' : ''}: ${r.warnings.map(w => w.message).join(' | ')})` : '');
  } else {
    if (r.settings) fail(name, 'should have been refused');
    else pass(name, `  refused: ${r.errors.map(e => e.message).join(' | ')}`);
  }
}

const skill = fs.readFileSync(path.join(root, 'docs/ai/claude-skill/capacity-charts/SKILL.md'), 'utf8');
for (const block of [...skill.matchAll(/```json\n([\s\S]*?)```/g)].map(m => m[1])) {
  let raw; try { raw = JSON.parse(block); } catch { continue; }
  const r = validateSpec(raw);
  if (!r.settings || !schemaCheck(raw)) fail('SKILL.md example', r.errors.map(e => e.message).join(' | ') || JSON.stringify(schemaCheck.errors));
  else pass('SKILL.md example');
}

console.log(failed ? `\n${failed} failed` : '\nAll spec tests passed');
process.exit(failed ? 1 : 0);
