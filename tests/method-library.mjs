import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {searchMethods} from '../plugins/ctf-mode/method-library.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const index = JSON.parse(readFileSync(root + 'method-library/method-index.json', 'utf8'));
const ledger = JSON.parse(readFileSync(root + 'method-library/case-ledger.json', 'utf8'));
const methods = new Map(index.methods.map(method => [method.id, method]));
const checks = [];
const check = (value, message) => assert.equal(value, true, message);

check(index.methods.length === 215, 'method count');
check(index.skillEntries.length === 18, 'skill entry count');
check(index.caseLibraries.length === 8, 'case library count');
check(index.methods.length + index.skillEntries.length + index.caseLibraries.length === 241, 'all skill markdown classified');
check(index.methods.every(method => existsSync(root + method.path)), 'method paths resolve');
check(new Set(index.methods.map(method => method.id)).size === index.methods.length, 'method ids unique');
checks.push('241 skill markdown files classified (215 methods, 18 skill entries, 8 case libraries)');

const wpCases = ledger.wpCases;
const pwnCases = wpCases.filter(item => item.category === 'PWN');
check(wpCases.length === 41, '41 WP cases');
check(pwnCases.length === 17, '17 PWN WP cases');
check(pwnCases.every(item => item.method_links.length > 0), 'PWN WPs mapped');
check(pwnCases.every(item => item.method_links.every(id => methods.has(id))), 'PWN method targets resolve');
check(wpCases.every(item => existsSync(item.writeup_path)), 'WP writeups exist');
check(['PWN14_hexachord','PWN16_shadowledger','PWN17_Ironclad'].every(id => pwnCases.find(item => item.id === id)?.method_links.some(link => methods.has(link))), 'new PWN WP cards mapped');
check(methods.has('pwn-exploit/references/constrained-polyglot'), 'constraint card indexed');
check(methods.has('pwn-exploit/references/kvm-guest-receipts'), 'KVM guest card indexed');
check(methods.has('pwn-exploit/references/windows-driver-ring'), 'Windows driver card indexed');
check(!methods.has('pwn-exploit/references/advanced-exploits'), 'case library excluded from methods');
check(ledger.caseLibraries.length === 8, 'case libraries retained privately');
checks.push('41 WPs in ledger; 17/17 PWN mapped; all method targets resolve; 3 new PWN cards present');

const original = [
  'tls-callback-psk','big-endian-uclibc','blind-oracle','gc-managed-runtime','js-engine-bytecode','protocol-data-only','decoy-triage','jit-sandbox','kvm-ioctl','kernel-no-attachment','heap-nibble','blind-forgery','qemu-device','threaded-queue','two-stage-service','leak-finding','browser-pwn',
];
check(original.every(name => methods.has('pwn-exploit/references/' + name)), 'original 17 cards indexed');
checks.push('original 17 PWN cards preserved/indexed plus 3 new PWN cards');

const casesQueries = [
  ['cFS cFE table upload whitelist', 'pwn-exploit/references/protocol-data-only'],
  ['Windows kernel driver cached pointer SipHash RING TXN', 'pwn-exploit/references/windows-driver-ring'],
  ['KVM guest ledger receipt ioctl MAC oracle', 'pwn-exploit/references/kvm-guest-receipts'],
  ['Rubik cube verifier machine code dual semantics', 'pwn-exploit/references/constrained-polyglot'],
  ['魔方 校验器 机器码 双语义', 'pwn-exploit/references/constrained-polyglot'],
  ['headless Firefox image document sync XHR JIT typed array', 'pwn-exploit/references/browser-pwn'],
  ['QEMU custom PCI device UAF', 'pwn-exploit/references/qemu-device'],
  ['TLS PSK callback fork oracle', 'pwn-exploit/references/tls-callback-psk'],
  ['no output seccomp blind oracle', 'pwn-exploit/references/blind-oracle'],
  ['heap high nibble key oracle unsorted', 'pwn-exploit/references/heap-nibble'],
];
for (const [query, expected] of casesQueries) {
  const result = searchMethods({observations: query, limit: 5});
  assert.equal(result.matches[0]?.id, expected, 'top result for: ' + query);
  check(!result.matches.some(match => match.id.includes('advanced-exploits')), 'case library not searchable');
}
const restricted = searchMethods({observations: 'browser jit heap tls', skills: ['pwn-exploit'], limit: 12});
check(restricted.matches.length > 0 && restricted.matches.every(match => match.skill === 'pwn-exploit'), 'skill filter');
check(!restricted.matches.some(match => match.id.includes('/advanced-exploits')), 'case libraries excluded from restricted search');
checks.push('known retrieval queries rank intended method cards first; skill filter and case exclusion verified');

console.log(JSON.stringify({ok: true, checks, externalModelCalls: 0, externalTargetRequests: 0}));
