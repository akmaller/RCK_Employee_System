"""Exercise the production HTTP server with terminal input closed."""
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
import unittest
import urllib.request
import urllib.error

SERVER = Path(__file__).resolve().parents[2] / 'frontend-runtime/server.mjs'


class FrontendRuntimeTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        root = Path(self.directory.name)
        (root / 'dist/assets').mkdir(parents=True)
        (root / 'dist/index.html').write_text('<html>synthetic application</html>')
        (root / 'dist/assets/test.js').write_text('console.log("synthetic")')
        (root / '.env').write_text('SYNTHETIC_PRIVATE_VALUE=must-not-be-served')
        with socket.socket() as listener:
            listener.bind(('127.0.0.1', 0))
            self.port = listener.getsockname()[1]
        self.env = {**os.environ, 'FRONTEND_PORT': str(self.port)}
        self.process = subprocess.Popen(['node', str(SERVER)], cwd=root, env=self.env,
                                        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.addCleanup(self.stop)
        for _ in range(40):
            try:
                self.fetch('/')
                break
            except OSError:
                if self.process.poll() is not None:
                    self.fail('Static frontend failed startup')
                time.sleep(.1)
        else:
            self.fail('Static frontend did not become ready')
        self.process.stdin.close()

    def stop(self):
        if self.process.poll() is None:
            self.process.terminate()
        self.process.wait(timeout=10)

    def fetch(self, path, host='pegawai.kodekita.id'):
        request = urllib.request.Request(f'http://127.0.0.1:{self.port}{path}', headers={'Host': host})
        try:
            response = urllib.request.urlopen(request, timeout=2)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            return response.status, response.headers, response.read()

    def test_spa_assets_host_and_file_isolation_survive_closed_terminal_input(self):
        time.sleep(1)
        self.assertIsNone(self.process.poll())
        status, headers, body = self.fetch('/settings/users')
        self.assertEqual(status, 200)
        self.assertIn(b'synthetic application', body)
        self.assertEqual(headers['Cache-Control'], 'no-cache')
        status, headers, body = self.fetch('/assets/test.js')
        self.assertEqual(status, 200)
        self.assertIn('javascript', headers['Content-Type'])
        self.assertEqual(self.fetch('/', host='untrusted.example')[0], 403)
        for path in ['/.env', '/%2e%2e/.env', '/assets/missing.js']:
            status, _, body = self.fetch(path)
            self.assertEqual(status, 404, path)
            self.assertNotIn(b'must-not-be-served', body)

    def test_port_conflict_fails_instead_of_silently_switching_port(self):
        result = subprocess.run(['node', str(SERVER)], cwd=self.directory.name, env=self.env,
                                stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=10)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('EADDRINUSE', result.stderr)
        self.assertEqual(self.fetch('/')[0], 200)
