/** Offline checks for tools/cleanroom_audit.py (self-test fixtures + CLI exit behavior). */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const python = process.env.PYTHON || 'python3';
const script = root + 'tools/cleanroom_audit.py';
const checks = [];

const out = execFileSync(python, [script, '--self-test'], {cwd: root, encoding: 'utf8', timeout: 60000});
const result = JSON.parse(out.trim().split('\n').slice(out.trim().split('\n').findIndex(line => line.startsWith('{'))).join('\n'));
assert.equal(result.ok, true, 'cleanroom audit self-test');
for (const name of [
  'clean fixture passes', 'attachment hash match', 'policy coordination tools skipped',
  'old workspace path flagged', 'broad /root/src scan flagged', 'web/WP access flagged',
  'symlink escape flagged', 'attachment mismatch flagged', 'workspace-scoped find allowed',
]) {
  assert(result.checks.includes(name), 'self-test checks: ' + name);
}
checks.push('cleanroom_audit self-test: ' + result.checks.length + ' fixtures pass');

const help = execFileSync(python, [script, '--help'], {cwd: root, encoding: 'utf8', timeout: 30000});
assert(help.includes('--workspace') && help.includes('--session-log') && help.includes('--attachment'));
checks.push('cleanroom_audit CLI exposes workspace/session/attachment flags');

const source = readFileSync(script, 'utf8');
assert(source.includes('dsh-cleanroom-audit-v1') && source.includes('POLICY_TOOLS'));
checks.push('audit schema and policy-tool exemption present');
console.log(JSON.stringify({ok: true, checks}));
