#!/usr/bin/env python3
import json
import os
from pathlib import Path
import signal
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.request
import urllib.error

stage = Path(sys.argv[1])
commit = sys.argv[2]
root = Path(__file__).resolve().parents[2]
processes = []
with tempfile.TemporaryDirectory(prefix='release-smoke-') as tmp:
    tmp = Path(tmp)
    database = tmp / 'database.db'
    database.touch()
    env = {**os.environ, 'DATABASE_URL': database.as_uri().replace('file://', 'file:'), 'DATABASE_PROVIDER': 'sqlite',
        'JWT_SECRET': 'synthetic-ci-only-secret-never-used-on-server', 'ADMIN_DEFAULT_USERNAME': 'smoke-test',
        'ADMIN_DEFAULT_PASSWORD': 'SyntheticCiPassword1!', 'PORT': '45040', 'CLIENT_ORIGIN': 'http://127.0.0.1',
        'SESSION_COOKIE_SECURE': 'false'}
    # Exercise the exact production engine, even if the runner has another
    # OpenSSL library installed alongside OpenSSL 3.
    env['PRISMA_QUERY_ENGINE_LIBRARY'] = str((stage / 'backend/node_modules/.prisma/client/libquery_engine-debian-openssl-3.0.x.so.node').resolve())
    subprocess.run(['node', str(root / 'backend/node_modules/prisma/build/index.js'), 'db', 'push', '--skip-generate'], cwd=root / 'backend', env=env, check=True)
    try:
        processes.append(subprocess.Popen(['node', 'dist/index.js'], cwd=stage / 'backend', env=env, start_new_session=True))
        processes.append(subprocess.Popen(['node', 'node_modules/vite/bin/vite.js', 'preview', '--configLoader', 'native', '--host', '127.0.0.1', '--port', '45173', '--strictPort'], cwd=stage / 'frontend', env=env, start_new_session=True))
        for _ in range(40):
            try:
                data = json.load(urllib.request.urlopen('http://127.0.0.1:45040/health/ready', timeout=2))
                assert data == {'status': 'ok', 'release': commit}
                request = urllib.request.Request('http://127.0.0.1:45173/', headers={'Host': 'pegawai.kodekita.id'})
                assert urllib.request.urlopen(request, timeout=2).status == 200
                break
            except Exception:
                if any(p.poll() is not None for p in processes):
                    raise RuntimeError('Packaged runtime terminated')
                time.sleep(.5)
        else:
            raise RuntimeError('Packaged runtime failed health checks')
        marker = stage / 'backend/.deployment-maintenance'
        marker.touch()
        try:
            urllib.request.urlopen('http://127.0.0.1:45040/api/users', timeout=2)
            raise RuntimeError('Maintenance gate did not block API')
        except urllib.error.HTTPError as error:
            assert error.code == 503
        marker.unlink()
        print('PACKAGED RUNTIME SMOKE PASSED')
    finally:
        for process in processes:
            if process.poll() is None:
                os.killpg(process.pid, signal.SIGTERM)
        for process in processes:
            process.wait(timeout=15)
