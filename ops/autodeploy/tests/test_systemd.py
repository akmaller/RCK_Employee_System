"""Linux integration test: equal st_dev does not guarantee rename across bind mounts."""
import os
from pathlib import Path
import platform
import subprocess
import sys
import tempfile
import unittest
import uuid

@unittest.skipUnless(os.environ.get('EMPLOYEE_TEST_SYSTEMD') == '1' and platform.system() == 'Linux' and os.geteuid() == 0, 'Requires isolated root systemd CI runner')
class SystemdMountTests(unittest.TestCase):
    def run_sandbox(self, writable, source, target):
        code = 'import os,sys;\ntry: os.rename(sys.argv[1],sys.argv[2])\nexcept OSError as e: print("RENAME_ERRNO",e.errno);sys.exit(e.errno)'
        return subprocess.run(['systemd-run', '--quiet', '--wait', '--pipe', '--collect', '--unit=employee-mount-test-' + uuid.uuid4().hex,
            '--property=ProtectSystem=strict', '--property=ReadWritePaths=' + ' '.join(map(str,writable)),
            sys.executable, '-c', code, str(source), str(target)], capture_output=True, text=True, timeout=30)
    def test_two_writable_mounts_reproduce_cross_device_failure(self):
        with tempfile.TemporaryDirectory(prefix='employee-mount-', dir='/var/tmp') as directory:
            root=Path(directory); app=root/'app'; releases=root/'releases'; app.mkdir(); releases.mkdir()
            source=app/'runtime';source.mkdir();(source/'code.js').write_text('synthetic')
            self.assertEqual(app.stat().st_dev,releases.stat().st_dev)
            result=self.run_sandbox([app,releases],source,releases/'legacy')
            self.assertNotEqual(result.returncode,0,result.stdout+result.stderr)
            self.assertIn('RENAME_ERRNO 18',result.stdout)
    def test_release_storage_inside_application_mount_can_switch_atomically(self):
        with tempfile.TemporaryDirectory(prefix='employee-mount-', dir='/var/tmp') as directory:
            app=Path(directory); releases=app/'.deploy';releases.mkdir();source=app/'runtime';source.mkdir()
            (source/'code.js').write_text('synthetic')
            result=self.run_sandbox([app],source,releases/'legacy')
            self.assertEqual(result.returncode,0,result.stdout+result.stderr)
            self.assertEqual((releases/'legacy/code.js').read_text(),'synthetic')
