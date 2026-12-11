#!/usr/bin/env python3
"""One-time root bootstrap; does not stop application services or grant SSH sudo."""
import hashlib
import io
import json
import os
from pathlib import Path
import platform
import pwd
import grp
import re
import shutil
import sqlite3
import subprocess
import tarfile
import urllib.request

APP = Path('/www/wwwroot/pegawai_bimata')
BASE = APP / '.deploy'
LIB = Path('/usr/local/lib/rck-employee-autodeploy')
STATE = Path('/var/lib/rck-employee-autodeploy')
CONFIG = Path('/etc/rck-employee-autodeploy')
NODE = '/www/server/nodejs/v22.19.0/bin'
GH_VERSION = '2.107.0'
GH_HASH = '3ff57ee1d323cf8ccb836f8fa4e59b9490aec0ebf596478e90f2ddd796bbb270'
SOURCE = Path(__file__).resolve().parent

if os.geteuid() != 0 or platform.system() != 'Linux' or platform.machine() != 'x86_64':
    raise SystemExit('Root on Linux x86_64 is required')
for command in ['systemctl', 'runuser', 'ps', 'node']:
    if command != 'node' and not shutil.which(command):
        raise SystemExit('Required command missing: ' + command)
assert Path(NODE, 'node').is_file(), 'Verified aaPanel Node version is missing'
assert re.fullmatch('[a-f0-9]{40}', (APP / '.release-commit').read_text().strip()), 'Live release marker missing'
for component in ['backend', 'frontend']:
    assert not (APP / component).is_symlink(), 'Project component root must be a directory'
for name in ['Pegawai_Bimata_backend', 'Pegawai_Bimata_Front']:
    assert Path('/www/server/nodejs/vhost/scripts', name + '.sh').is_file()
url = re.search(r'^DATABASE_URL\s*=\s*(.+)$', (APP / 'backend/.env').read_text(), re.M)
assert url, 'SQLite DATABASE_URL is required'
value = url[1].strip().strip('\"\'')
assert value.startswith('file:'), 'Automatic deployment supports this SQLite installation only'
database = Path(value[5:])
if not database.is_absolute():
    database = APP / 'backend/prisma' / database
database = database.resolve()
assert database == APP / 'backend/data/rck_employee_system.db', 'Unexpected database location'
db = sqlite3.connect(database.as_uri() + '?mode=ro', uri=True)
assert db.execute('PRAGMA quick_check').fetchone()[0] == 'ok', 'Database integrity check failed'
columns = {row[1] for row in db.execute('PRAGMA table_info("User")')}
assert {'email', 'authVersion', 'twoFactorEnabled'} <= columns, 'Complete the user-security migration first'
db.close()
for directory in [BASE, LIB, STATE, CONFIG]:
    directory.mkdir(parents=True, exist_ok=True)
    directory.chmod(0o750 if directory == BASE else 0o700)
    os.chown(directory, 0, grp.getgrnam('www').gr_gid if directory == BASE else 0)
assert BASE.stat().st_dev == APP.stat().st_dev, 'Atomic switching requires one filesystem'
config_file = CONFIG / 'config.json'
existing_config = json.loads(config_file.read_text()) if config_file.exists() else None
if existing_config and existing_config.get('base') != str(BASE):
    if (APP / 'backend/dist').is_symlink() or (APP / 'frontend/dist').is_symlink():
        raise SystemExit('An active managed layout needs reviewed relocation; no changes were made')
active = subprocess.run(['systemctl', 'is-active', '--quiet', 'rck-employee-autodeploy.service']).returncode == 0
if active:
    subprocess.run(['systemctl', 'stop', 'rck-employee-autodeploy.service'], check=True)
# Official CLI release pinned by its independently recorded GitHub asset SHA-256.
archive = LIB / ('gh-' + GH_VERSION + '.tar.gz')
if not (LIB / 'gh').exists():
    request = urllib.request.Request('https://github.com/cli/cli/releases/download/v' + GH_VERSION + '/gh_' + GH_VERSION + '_linux_amd64.tar.gz', headers={'User-Agent': 'rck-employee-bootstrap'})
    with urllib.request.urlopen(request, timeout=90) as response, archive.open('wb') as out:
        shutil.copyfileobj(response, out)
    assert hashlib.sha256(archive.read_bytes()).hexdigest() == GH_HASH, 'GitHub CLI checksum mismatch'
    with tarfile.open(archive, 'r:gz') as tar:
        member = tar.getmember('gh_' + GH_VERSION + '_linux_amd64/bin/gh')
        assert member.isfile(), 'Invalid CLI package'
        with tar.extractfile(member) as inp, (LIB / 'gh').open('wb') as out:
            shutil.copyfileobj(inp, out)
    (LIB / 'gh').chmod(0o755)
    archive.unlink()
assert '2.107.0' in subprocess.check_output([str(LIB / 'gh'), '--version'], text=True)
shutil.copyfile(SOURCE / 'agent.py', LIB / 'agent.py')
(LIB / 'agent.py').chmod(0o700)
if not config_file.exists():
    schema = hashlib.sha256((APP / 'backend/prisma/schema.prisma').read_bytes()).hexdigest()
    config_file.write_text(json.dumps({'app': str(APP), 'base': str(BASE), 'state': str(STATE),
        'database': str(database), 'node_bin': NODE, 'gh': str(LIB / 'gh'),
        'repository_id': 1074859468, 'approved_schema_sha256': schema}, indent=2) + '\n')
    config_file.chmod(0o600)
elif existing_config.get('base') != str(BASE):
    # Recover the first-install layout after namespace/cross-mount activation failed.
    existing_config['base'] = str(BASE)
    config_file.write_text(json.dumps(existing_config, indent=2) + '\n')
    config_file.chmod(0o600)
# Protect managed bindings; persistent application data stays writable by www.
uid = pwd.getpwnam('www').pw_uid
gid = grp.getgrnam('www').gr_gid
for path in [APP, APP / 'backend', APP / 'frontend']:
    os.chown(path, 0, gid)
    path.chmod(0o755)
for path in [APP / 'backend/uploads', APP / 'backend/uploads/branding', APP / 'backend/uploads/employees', APP / 'backend/tmp']:
    path.mkdir(parents=True, exist_ok=True)
    os.chown(path, uid, gid)
    path.chmod(0o750)
shutil.copyfile(SOURCE / 'employee-autodeploy.service', '/etc/systemd/system/rck-employee-autodeploy.service')
Path('/etc/systemd/system/rck-employee-autodeploy.service').chmod(0o644)
subprocess.run(['systemctl', 'daemon-reload'], check=True)
subprocess.run(['systemctl', 'enable', '--now', 'rck-employee-autodeploy.service'], check=True)
print('AUTODEPLOY INSTALLED. The running app stays active until a verified release is ready.')
print('Status: cat /www/wwwroot/pegawai_bimata/.autodeploy-status.json')
print('Logs: journalctl -u rck-employee-autodeploy.service -n 50 --no-pager')
