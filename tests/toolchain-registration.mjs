/** Offline checks: Ghidra/UE/Android toolchain entries registered in doctor + tool docs + manifest. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const checks = [];
const doctor = readFileSync(root + 'skills/ghidra-core/scripts/doctor.py', 'utf8');
for (const name of ['ghidra-install', 'ghidra-headless', 'ghidra-rpc-driver', 'ghidra-rpc-venv',
  'retoc', 'repak', 'oodle-ue', 'android-sdk', 'emulator', 'avdmanager', 'sdkmanager',
  'wine', 'winetricks', 'qemu', 'qemu-system-aarch64', 'qemu-nbd', 'swtpm', 'vmrun(windows-host)']) {
  assert(doctor.includes('name="' + name + '"'), 'doctor TOOL_REGISTRY_LINUX contains: ' + name);
}
checks.push('Ghidra/UE/Android plus Wine/QEMU/VM windows-host toolchain registered in doctor TOOL_REGISTRY_LINUX');

const docs = {
  'skills/re-unpack/references/tools.md': ['/usr/local/bin/retoc', '/usr/local/bin/repak', '/opt/ctf-tools/ue', 'ensure'],
  'skills/android-re/references/tools.md': ['/root/android-sdk', '/usr/local/bin/emulator', 'ES3.2', '/usr/local/bin/avdmanager'],
  'skills/ghidra-static/references/tools.md': ['/opt/ghidra', '/usr/local/bin/analyzeHeadless', 'rpc_driver.py ensure'],
  'skills/re-dynamic/references/tools.md': ['/usr/bin/wine', 'winetricks', 'qemu-system-aarch64', '/usr/local/bin/vmrun', 'swtpm', 'windows_lab_assets.py'],
};
for (const [rel, needles] of Object.entries(docs)) {
  const text = readFileSync(root + rel, 'utf8');
  for (const needle of needles) assert(text.includes(needle), rel + ' mentions ' + needle);
}
checks.push('skill tool reference docs list Ghidra/UE/Android wrappers and boundaries');

const manifest = JSON.parse(readFileSync(root + 'tools/install-manifest.json', 'utf8'));
for (const rel of ['skills/ghidra-core/scripts/doctor.py', 'skills/re-unpack/references/tools.md',
  'skills/android-re/references/tools.md', 'skills/ghidra-static/references/tools.md']) {
  assert(manifest.includes(rel), 'install manifest includes: ' + rel);
}
checks.push('toolchain registration files present in install manifest');
console.log(JSON.stringify({ok: true, checks}));
