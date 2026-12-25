import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = p => readFileSync(root + p, 'utf8');
const cardPath = 'skills/ctf-web/references/signed-cookie-kdf-recovery.md';
const postmortemPath = 'docs/SIGNED-COOKIE-KDF-POSTMORTEM-2026-12-25.md';
const sidecarPath = '/root/src/capability-sources/web/metadata/web-signed-cookie-kdf-recovery.yaml';
const checks = [];
const check = (value, message) => assert.equal(value, true, message);

const card = read(cardPath);
const postmortem = read(postmortemPath);
const webSkill = read('skills/ctf-web/SKILL.md');
const supervisor = read('skills/ctf-supervisor/SKILL.md');
const index = JSON.parse(read('method-library/method-index.json'));
const external = existsSync(sidecarPath) && existsSync('/root/src/capability-sources/web/evals.yaml');
const evalsText = external ? readFileSync('/root/src/capability-sources/web/evals.yaml', 'utf8') : '';
const sidecarText = existsSync(sidecarPath) ? readFileSync(sidecarPath, 'utf8') : '';

check(existsSync(root + cardPath), 'KDF card exists');
check(existsSync(root + postmortemPath), 'KDF postmortem exists');
check(Buffer.byteLength(card) < 20480, 'KDF card stays under injectable size policy');
for (const term of ['HMAC', 'fromhex', 'key_length', 'payload_b64', '结构覆盖', '未覆盖', '候选']) {
  check(card.includes(term), `KDF card covers ${term}`);
}
check(/HMAC\(key = salt_bytes, msg = hex_decode\(instance_id\) \+ salt_bytes\)/.test(card), 'KDF card states the three-slot construction');
check(/文本拼接 vs 字节拼接|ASCII.*hex|hex.*ASCII/.test(card), 'KDF card distinguishes ASCII and hex-byte concatenation');
for (const term of ['4 个不同用户', '离线', '265', '152', '规则 26/27', 'E2']) {
  check(postmortem.includes(term), `postmortem records ${term}`);
}
check(webSkill.includes('signed-cookie-kdf-recovery.md'), 'ctf-web SKILL links KDF card');
check(/^26\./m.test(supervisor) && /^27\./m.test(supervisor), 'supervisor has rules 26 and 27');
for (const term of ['KDF', '未覆盖结构类', '2,527', 'inconclusive', '结构覆盖']) {
  check(supervisor.includes(term), `supervisor rules cover ${term}`);
}
if (external) {
  check(/^id: web-signed-cookie-kdf-recovery$/m.test(sidecarText), 'sidecar id matches');
  check(/^delivery: \[injectable\]$/m.test(sidecarText), 'sidecar delivery is injectable');
  check(/^evidence_level: E2$/m.test(sidecarText) && /^scope: \[verified-local, version-bound\]$/m.test(sidecarText), 'sidecar records E2 verified-local');
  check(sidecarText.includes('file: ' + cardPath), 'sidecar file matches card');
  check(/^source_refs: \[src-web-kdf-cookie-postmortem\]$/m.test(sidecarText), 'sidecar has private source refs');
}
const entry = index.methods.find(m => m.id === 'ctf-web/references/signed-cookie-kdf-recovery');
check(!!entry && entry.injectable === true, 'method-index contains injectable KDF card');
check(index.methods.length === 315 && index.methods.filter(m => m.injectable).length === 250, 'method counts include KDF card');
const catalog = JSON.parse(read('plugins/analysis-memory/knowledge-catalog.json'));
const manifest = JSON.parse(read('tools/install-manifest.json'));
check(catalog.cards.some(c => c.id === 'web-signed-cookie-kdf-recovery' && c.evidence_level === 'E2'), 'knowledge catalog includes KDF card with E2 metadata');
check(manifest.includes(cardPath), 'install manifest includes KDF card');
if (external) {
  check(/id: positive-kdf-cookie[\s\S]*?expect: \[ctf-web\/references\/signed-cookie-kdf-recovery\]/.test(evalsText), 'positive eval expects KDF card');
  check(/id: negative-kdf-vs-jwt[\s\S]*?forbid: \[ctf-web\/references\/signed-cookie-kdf-recovery\]/.test(evalsText), 'negative eval forbids KDF card');
}
for (const [name, text] of [['card', card], ['postmortem', postmortem]]) {
  check(!/flag\{/i.test(text), `${name} has no flag literal`);
  check(!/https?:\/\//i.test(text), `${name} has no target URL`);
  check(!/_WriteUp\.md|WriteUp\.md/i.test(text), `${name} has no WP filename`);
  check(!/[0-9a-f]{32}/i.test(text), `${name} has no 32-hex key material`);
}
checks.push('signed-cookie KDF card/postmortem and method index verified; sidecar/evals checked when capability-sources present; no target/flag/key literals');
console.log(JSON.stringify({ok: true, checks}));
