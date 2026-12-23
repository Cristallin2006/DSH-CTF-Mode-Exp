#!/usr/bin/env python3
"""Regression for skills/ctf-web/scripts/web_lab_sandbox.sh (Linux root + bwrap only)."""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'skills/ctf-web/scripts/web_lab_sandbox.sh'


@unittest.skipUnless(
    sys.platform == 'linux' and os.geteuid() == 0 and shutil.which('bwrap') and shutil.which('setpriv'),
    'requires Linux root with bwrap and setpriv',
)
class WebLabSandboxTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix='web-lab-sandbox-test-', dir='/srv' if Path('/srv').is_dir() else '/var/tmp')
        self.base = Path(self.tmp.name)
        self.base.chmod(0o755)
        self.work = self.base / 'work'
        self.work.mkdir(mode=0o755)
        (self.work / 'app.py').write_text('print("ok")\n')
        self.hidden = self.base / 'backend'
        self.hidden.mkdir(mode=0o755)
        (self.hidden / 'service-secret.txt').write_text('HIDDEN_BACKEND_SECRET\n')
        self.mask = self.base / 'host-secret.txt'
        self.mask.write_text('HOST_SECRET_VALUE\n')

    def tearDown(self):
        self.tmp.cleanup()

    def test_check_passes_and_hides_tree_and_masks_file(self):
        result = subprocess.run(
            [str(SCRIPT), '--check', '--no-defaults', '--hide', str(self.hidden),
             '--mask-file', str(self.mask), '--workdir', str(self.work)],
            capture_output=True, text=True, timeout=30,
        )
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        self.assertIn('PASS hidden:', result.stdout)
        self.assertIn('PASS masked:', result.stdout)
        self.assertIn('PASS workdir:', result.stdout)
        self.assertIn('ISOLATION CHECK: PASS', result.stdout)

    def test_process_cannot_read_hidden_tree_or_masked_secret(self):
        probe = (
            'printf "uid=%s\\n" "$(id -u)"; '
            'if cat ' + str(self.hidden / 'service-secret.txt') + ' 2>/dev/null; then echo LEAK_HIDDEN; fi; '
            'if cat ' + str(self.mask) + ' 2>/dev/null | grep -q HOST_SECRET_VALUE; then echo LEAK_MASK; fi; '
            'echo TMP=$(touch /tmp/.probe && echo ok || echo fail)'
        )
        result = subprocess.run(
            [str(SCRIPT), '--no-defaults', '--hide', str(self.hidden),
             '--mask-file', str(self.mask), '--workdir', str(self.work),
             '--', '/bin/sh', '-c', probe],
            capture_output=True, text=True, timeout=30,
        )
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        self.assertIn('uid=65534', result.stdout)
        self.assertNotIn('HIDDEN_BACKEND_SECRET', result.stdout)
        self.assertNotIn('HOST_SECRET_VALUE', result.stdout)
        self.assertNotIn('LEAK_HIDDEN', result.stdout)
        self.assertNotIn('LEAK_MASK', result.stdout)
        self.assertIn('TMP=ok', result.stdout)


if __name__ == '__main__':
    unittest.main(verbosity=2)
