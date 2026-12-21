/** Offline self-tests for Windows kernel lab cache/VM tools and their registry entry points. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const python = process.env.PYTHON || 'python3';
const checks = [];

for (const script of ['windows_lab_assets.py', 'windows_vm_ctl.py']) {
  const stdout = execFileSync(python, [root + 'skills/pwn-exploit/scripts/' + script, 'self-test'], {
    cwd: root,
    encoding: 'utf8',
    timeout: 30000,
  });
  const result = JSON.parse(stdout.trim().split('\n').pop());
  assert.equal(result.ok, true, script + ' self-test');
  checks.push(script + ' self-test: ok');
}

const doctor = readFileSync(root + 'skills/ghidra-core/scripts/doctor.py', 'utf8');
for (const name of ['qemu-img', 'ovmf', 'kvm', 'wimlib-imagex', '7z', 'genisoimage', 'mcopy',
  'mkfs.vfat', 'ntfs-3g', 'aria2c', 'llvm-pdbutil-18', 'swtpm', 'windows-kernel-lab']) {
  assert(doctor.includes(name), 'doctor registry contains: ' + name);
}
checks.push('Windows kernel lab tools and refs registered in doctor toolchain');

const manifest = JSON.parse(readFileSync(root + 'tools/install-manifest.json', 'utf8'));
for (const rel of [
  'skills/pwn-exploit/references/windows-kernel-driver.md',
  'skills/pwn-exploit/references/windows-kernel-wdm-ioctl.md',
  'skills/pwn-exploit/references/windows-kernel-pool.md',
  'skills/pwn-exploit/references/windows-kernel-pipe-dqe.md',
  'skills/pwn-exploit/references/windows-kernel-objects.md',
  'skills/pwn-exploit/references/windows-kernel-mitigations.md',
  'skills/pwn-exploit/references/windows-kernel-build-profile.md',
  'skills/pwn-exploit/references/windows-kernel-lab.md',
  'skills/pwn-exploit/scripts/windows_lab_assets.py',
  'skills/pwn-exploit/scripts/windows_vm_ctl.py',
  'skills/pwn-exploit/references/format-shell-quote-injection.md',
  'skills/pwn-exploit/references/stream-transform-oracle.md',
  'skills/pwn-exploit/references/riscv-keystone-enclave-ocall.md',
  'skills/pwn-exploit/references/fixed-address-static-pwn.md',
  'skills/pwn-exploit/references/two-pass-parser-validator-desync.md',
  'skills/pwn-exploit/references/bigint-serializer-rop.md',
  'skills/pwn-exploit/references/object-array-negative-index.md',
]) {
  assert(manifest.includes(rel), 'legacy install manifest includes: ' + rel);
}
checks.push('Windows kernel cards and lab scripts listed in install manifest');

console.log(JSON.stringify({ok: true, checks, externalModelCalls: 0, externalTargetRequests: 0}));
