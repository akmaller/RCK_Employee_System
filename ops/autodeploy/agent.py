#!/usr/bin/env python3
"""Fixed privileged controller. Application code runs only as www, never as root."""
import argparse
import fcntl
import grp
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import pwd
import re
import shutil
import signal
import socket
import sqlite3
import stat
import subprocess
import tarfile
import tempfile
import time
import urllib.error
import urllib.request

REPOSITORY = 'akmaller/RCK_Employee_System'
WORKFLOW = REPOSITORY + '/.github/workflows/employee-release.yml'
SHA = re.compile(r'^[a-f0-9]{40}$')
BINDINGS = {
    'backend': ['dist', 'node_modules', 'prisma', 'scripts', 'src', 'package.json', 'package-lock.json', 'release.json'],
    'frontend': ['dist', 'node_modules', 'src', 'package.json', 'package-lock.json', 'vite.config.ts'],
}

class DeployError(Exception):
    pass


def atomic_json(path, data, mode=0o600):
    path = Path(path)
    tmp = path.with_name(path.name + '.tmp')
    with tmp.open('w') as f:
        json.dump(data, f, indent=2)
        f.flush()
        os.fsync(f.fileno())
    tmp.chmod(mode)
    os.replace(tmp, path)
    sync_directory(path.parent)


def sync_directory(path):
    fd = os.open(path, os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def durable_text(path, value, mode=0o600):
    path = Path(path)
    tmp = path.with_name(path.name + ".tmp")
    with tmp.open("w") as f:
        f.write(value)
        f.flush()
        os.fsync(f.fileno())
    tmp.chmod(mode)
    os.replace(tmp, path)
    sync_directory(path.parent)


def swap_link(path, target):
    path = Path(path)
    tmp = path.with_name(path.name + '.next')
    if tmp.is_symlink():
        tmp.unlink()
    os.symlink(str(target), tmp)
    os.replace(tmp, path)
    sync_directory(path.parent)


def safe_extract(archive, destination):
    """Validate the entire archive before writing; no devices, hardlinks or escaping links."""
    destination = Path(destination)
    with tarfile.open(archive, 'r:gz') as tar:
        members = []
        size = 0
        for member in tar:
            size += member.size
            if member.size < 0 or len(members) >= 100000 or size > 1024 ** 3:
                raise DeployError('Artifact exceeds size limits')
            members.append(member)
        seen = set()
        links = set()
        for m in members:
            p = PurePosixPath(m.name)
            if p.is_absolute() or '..' in p.parts or not p.parts or m.name in seen:
                raise DeployError('Unsafe or duplicate archive path')
            seen.add(m.name)
            if p.parts[0] not in ('backend', 'frontend', 'manifest.json'):
                raise DeployError('Unexpected archive content')
            if any(v in ('.env', '.git') for v in p.parts) or (len(p.parts) > 1 and p.parts[1] in ('data', 'uploads')):
                raise DeployError('Runtime secrets or data in artifact')
            if not (m.isfile() or m.isdir() or m.issym()) or m.mode & 0o6000:
                raise DeployError('Unsafe archive entry type or permissions')
            if m.issym():
                target = (destination / p.parent / m.linkname).resolve()
                if PurePosixPath(m.linkname).is_absolute() or not target.is_relative_to(destination.resolve()):
                    raise DeployError('Escaping archive symlink')
                links.add(p)
        for m in members:
            if any(parent in links for parent in PurePosixPath(m.name).parents):
                raise DeployError('Archive writes through a symlink')
        # extract only regular files/directories first, then internal symbolic links.
        for m in sorted(members, key=lambda item: item.issym()):
            target = destination / m.name
            if m.isdir():
                target.mkdir(parents=True, exist_ok=True)
            elif m.isfile():
                target.parent.mkdir(parents=True, exist_ok=True)
                with target.open('xb') as out, tar.extractfile(m) as inp:
                    shutil.copyfileobj(inp, out)
                target.chmod(0o750 if m.mode & 0o111 else 0o640)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                target.symlink_to(m.linkname)
        for link in links:
            try:
                if not (destination / link).resolve().is_relative_to(destination.resolve()):
                    raise DeployError('Escaping archive symlink chain')
            except RuntimeError as error:
                raise DeployError('Cyclic archive symlink') from error


def command(args, timeout=120):
    env = {**os.environ, 'GH_CONFIG_DIR': '/var/lib/rck-employee-autodeploy/gh-config', 'GH_PROMPT_DISABLED': '1', 'XDG_CACHE_HOME': '/var/lib/rck-employee-autodeploy/cache'}
    env.pop('GH_TOKEN', None)
    env.pop('GITHUB_TOKEN', None)
    result = subprocess.run(args, env=env, capture_output=True, text=True, timeout=timeout)
    if result.returncode:
        print(result.stderr[-2000:], flush=True)
        raise DeployError('Command failed: ' + Path(str(args[0])).name)
    return result.stdout


def get_json(url):
    request = urllib.request.Request(url, headers={'Accept': 'application/vnd.github+json', 'User-Agent': 'rck-employee-deploy/1'})
    with urllib.request.urlopen(request, timeout=30) as response:
        if int(response.headers.get('Content-Length', '0')) > 2 * 1024 ** 2:
            raise DeployError('Oversized metadata')
        data = response.read(2 * 1024 ** 2 + 1)
        if len(data) > 2 * 1024 ** 2:
            raise DeployError('Oversized metadata')
        return json.loads(data)


def download(url, target, limit):
    if not url.startswith('https://github.com/' + REPOSITORY + '/releases/download/'):
        raise DeployError('Unexpected artifact URL')
    with urllib.request.urlopen(url, timeout=90) as response, Path(target).open('xb') as out:
        total = 0
        while True:
            data = response.read(1024 * 1024)
            if not data:
                break
            total += len(data)
            if total > limit:
                raise DeployError('Oversized download')
            out.write(data)


class Services:
    def __init__(self, config):
        self.app = Path(config['app'])
        self.node = config['node_bin']
        self.uid = pwd.getpwnam('www').pw_uid
        self.scripts = Path('/www/server/nodejs/vhost/scripts')

    def stop(self):
        roots = []
        for name, component in [('Pegawai_Bimata_backend', 'backend'), ('Pegawai_Bimata_Front', 'frontend')]:
            pidfile = Path('/www/server/nodejs/vhost/pids') / (name + '.pid')
            if not pidfile.exists():
                continue
            pid = int(pidfile.read_text().strip())
            proc = Path('/proc') / str(pid)
            if not proc.exists():
                continue
            if proc.stat().st_uid != self.uid or (proc / 'cwd').resolve() != self.app / component:
                raise DeployError('Unexpected service PID; refusing to signal')
            roots.append(pid)
        rows = [tuple(map(int, r.split())) for r in subprocess.check_output(['ps', '-eo', 'pid=,ppid='], text=True).splitlines()]
        processes = set(roots)
        while True:
            children = {pid for pid, parent in rows if parent in processes}
            if children <= processes:
                break
            processes |= children
        for pid in processes:
            try:
                if Path('/proc', str(pid)).stat().st_uid == self.uid:
                    os.kill(pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
            except FileNotFoundError:
                pass
        for _ in range(20):
            def still_running(pid):
                try:
                    return Path('/proc', str(pid), 'stat').read_text().split()[2] != 'Z'
                except (FileNotFoundError, ProcessLookupError):
                    return False
            alive = any(still_running(pid) for pid in processes)
            if not alive and not any(self.open_port(p) for p in (4040, 5173)):
                return
            time.sleep(1)
        raise DeployError('Service did not stop')

    @staticmethod
    def open_port(port):
        with socket.socket() as s:
            s.settimeout(.5)
            return s.connect_ex(('127.0.0.1', port)) == 0

    def start(self, only_missing=False):
        for port, name in ((4040, 'Pegawai_Bimata_backend'), (5173, 'Pegawai_Bimata_Front')):
            if only_missing and self.open_port(port):
                continue
            command(['runuser', '-u', 'www', '--', 'env', 'PATH=' + self.node + ':/usr/bin:/bin',
                     'npm_config_cache=/www/server/nodejs/cache', 'bash', str(self.scripts / (name + '.sh'))])

    def healthy(self, sha, legacy=False, maintenance=False):
        for _ in range(40):
            try:
                route = '/health' if legacy else '/health/ready'
                data = get_json('http://127.0.0.1:4040' + route)
                if data.get('status') != 'ok' or (not legacy and data.get('release') != sha):
                    raise DeployError('Backend release/readiness mismatch')
                req = urllib.request.Request('http://127.0.0.1:5173/', headers={'Host': 'pegawai.kodekita.id'})
                with urllib.request.urlopen(req, timeout=3) as r:
                    html = r.read(100000).decode()
                    if r.status != 200 or '<div id="root"' not in html:
                        raise DeployError('Frontend check failed')
                match = re.search(r'src="(/assets/[^"<>]+\.js)"', html)
                if not match:
                    raise DeployError('Frontend asset missing')
                with urllib.request.urlopen('http://127.0.0.1:5173' + match[1], timeout=5) as r:
                    if r.status != 200 or 'javascript' not in r.headers.get('Content-Type', ''):
                        raise DeployError('Frontend asset check failed')
                try:
                    urllib.request.urlopen('http://127.0.0.1:4040/api/users', timeout=3)
                    raise DeployError('User API is not protected')
                except urllib.error.HTTPError as error:
                    if error.code not in ({401, 503} if legacy and maintenance else {503} if maintenance else {401}) or 'application/json' not in error.headers.get('Content-Type', ''):
                        raise
                return
            except Exception:
                time.sleep(1)
        raise DeployError('Release failed readiness checks')


class Deployer:
    def __init__(self, config, services=None):
        self.config = config
        self.app = Path(config['app'])
        self.base = Path(config['base'])
        self.state = Path(config['state'])
        self.services = services or Services(config)
        self.base.mkdir(parents=True, exist_ok=True)
        self.state.mkdir(parents=True, exist_ok=True)

    def status(self, stage, sha=None, reason=None):
        active = self.app / '.release-commit'
        data = {'status': stage, 'candidate': sha, 'active': active.read_text().strip() if active.exists() else None,
                'updated_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
        if reason:
            data['reason'] = reason
        atomic_json(self.state / 'status.json', data)
        atomic_json(self.app / '.autodeploy-status.json', data, 0o644)
        print(json.dumps(data), flush=True)

    def prepare(self, archive, sha):
        if not SHA.fullmatch(sha):
            raise DeployError('Invalid source commit')
        releases = self.base / 'releases'
        releases.mkdir(exist_ok=True)
        releases.chmod(0o750)
        if os.geteuid() == 0:
            os.chown(releases, 0, grp.getgrnam('www').gr_gid)
        final = releases / sha
        if final.exists():
            raise DeployError('Release already exists; manual retry required')
        stage = Path(tempfile.mkdtemp(prefix='.prepare-', dir=releases))
        try:
            safe_extract(archive, stage)
            manifest = json.loads((stage / 'manifest.json').read_text())
            digest = hashlib.sha256((stage / 'backend/prisma/schema.prisma').read_bytes()).hexdigest()
            if manifest.get('version') != 1 or manifest.get('commit') != sha or manifest.get('repository') != REPOSITORY:
                raise DeployError('Manifest identity mismatch')
            if manifest.get('platform') != 'linux-x64' or manifest.get('schema_sha256') != digest:
                raise DeployError('Manifest platform/schema mismatch')
            if digest != self.config['approved_schema_sha256']:
                raise DeployError('Database schema changed; manual reviewed migration required')
            for component, names in BINDINGS.items():
                for name in names:
                    if not (stage / component / name).exists():
                        raise DeployError('Incomplete release')
            if json.loads((stage / 'backend/release.json').read_text()).get('commit') != sha:
                raise DeployError('Backend release metadata mismatch')
            # Validate runtime dependencies needed by the fixed aaPanel start commands.
            for p in ['backend/dist/index.js', 'backend/node_modules/@prisma/client/package.json',
                      'backend/node_modules/.prisma/client/index.js', 'frontend/dist/index.html',
                      'frontend/node_modules/vite/package.json']:
                if not (stage / p).is_file():
                    raise DeployError('Required runtime file missing')
            self.seal(stage)
            for name in ('data', 'uploads'):
                (stage / 'backend' / name).symlink_to(self.app / 'backend' / name)
            (stage / 'backend/.env').symlink_to(self.app / 'backend/.env')
            os.rename(stage, final)
            return final
        except BaseException:
            shutil.rmtree(stage)
            raise

    def seal(self, tree):
        gid = self.config.get('www_gid', grp.getgrnam('www').gr_gid if os.name == 'posix' and os.geteuid() == 0 else os.getgid())
        for root, dirs, files in os.walk(tree, followlinks=False):
            for path in [Path(root)] + [Path(root) / name for name in dirs + files]:
                if os.geteuid() == 0:
                    os.lchown(path, 0, gid)
                if not path.is_symlink():
                    path.chmod(0o750 if path.is_dir() or path.stat().st_mode & 0o111 else 0o640)

    def backup_database(self, backup):
        source = sqlite3.connect(Path(self.config['database']).as_uri() + '?mode=ro', uri=True, timeout=10)
        target = sqlite3.connect(backup)
        try:
            source.backup(target)
            if target.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
                raise DeployError('Database backup check failed')
        finally:
            source.close()
            target.close()
        backup.chmod(0o600)

    def activate(self, release, sha):
        current = self.base / 'current'
        previous = current.resolve() if current.is_symlink() else None
        old_sha = (self.app / '.release-commit').read_text().strip()
        backup_dir = self.state / 'backups' / (time.strftime('%Y%m%dT%H%M%S') + '-' + sha[:12])
        backup_dir.mkdir(parents=True)
        db_backup = backup_dir / 'database.db'
        journal = {'candidate': sha, 'previous': str(previous) if previous else None, 'old_sha': old_sha,
                   'database_backup': str(db_backup), 'legacy_moves': [], 'phase': 'preparing', 'backup_complete': False}
        journal_path = self.state / 'transaction.json'
        stopped = False
        try:
            journal['phase'] = 'stopping'
            atomic_json(journal_path, journal)
            durable_text(self.app / 'backend/.deployment-maintenance', 'deployment in progress\n')
            stopped = True
            self.services.stop()
            self.backup_database(db_backup)
            journal['backup_complete'] = True
            atomic_json(journal_path, journal)
            if previous is None:
                legacy = self.base / 'legacy' / ('initial-' + old_sha + '-' + str(time.time_ns()))
                legacy.mkdir(parents=True, exist_ok=False)
                for component, names in BINDINGS.items():
                    (legacy / component).mkdir()
                    for name in names:
                        src = self.app / component / name
                        if src.is_symlink():
                            raise DeployError('Unexpected existing symlink during initial setup')
                        if src.exists():
                            dst = legacy / component / name
                            # Journal before each rename so interruption is recoverable.
                            journal['legacy_moves'].append([str(src), str(dst)])
                            atomic_json(journal_path, journal)
                            os.rename(src, dst)
                journal['previous'] = str(legacy)
                for name in ('data', 'uploads'):
                    (legacy / 'backend' / name).symlink_to(self.app / 'backend' / name)
                previous = legacy
            journal['phase'] = 'switching'
            atomic_json(journal_path, journal)
            swap_link(current, release)
            for component, names in BINDINGS.items():
                for name in names:
                    path = self.app / component / name
                    if path.is_symlink():
                        if os.readlink(path) != str(current / component / name):
                            raise DeployError('Live binding was changed outside the deployer')
                    elif path.exists():
                        raise DeployError('Live binding is not a managed symlink')
                    else:
                        path.symlink_to(current / component / name)
            journal['phase'] = 'verifying'
            atomic_json(journal_path, journal)
            self.services.start()
            self.services.healthy(sha, maintenance=True)
            durable_text(self.app / '.release-commit', sha + '\n', 0o644)
            journal_path.unlink()
            sync_directory(self.state)
            (self.app / 'backend/.deployment-maintenance').unlink(missing_ok=True)
            sync_directory(self.app / 'backend')
            self.status('deployed', sha)
            self.prune()
        except BaseException:
            if stopped:
                self.recover(journal)
            elif journal_path.exists():
                journal_path.unlink()
            raise

    def recover(self, journal=None):
        path = self.state / 'transaction.json'
        if journal is None:
            if not path.exists():
                marker = self.app / 'backend/.deployment-maintenance'
                if marker.exists():
                    active = (self.app / '.release-commit').read_text().strip()
                    if not (self.base / 'current').is_symlink():
                        raise DeployError('Unmanaged maintenance marker requires manual review')
                    self.services.healthy(active, maintenance=True)
                    marker.unlink()
                    sync_directory(marker.parent)
                return
            journal = json.loads(path.read_text())
        moves = journal['legacy_moves']
        legacy = bool(moves) or not journal.get('previous')
        if not journal.get('rollback_restored'):
            self.services.stop()
            current = self.base / 'current'
            if moves:
                for component, names in BINDINGS.items():
                    for name in names:
                        p = self.app / component / name
                        if p.is_symlink() and str(self.base / 'current') in os.readlink(p):
                            p.unlink()
                for src, dst in reversed(moves):
                    if Path(dst).exists():
                        os.rename(dst, src)
                if current.is_symlink():
                    current.unlink()
            elif journal.get('previous'):
                swap_link(current, journal['previous'])
            backup = Path(journal['database_backup'])
            # Candidate code cannot write rows before the verifying/startup phase.
            # Never replay an old database snapshot merely because legacy health failed.
            if journal.get('phase') == 'verifying' and journal.get('backup_complete') and backup.is_file():
                target_path = Path(self.config['database'])
                source = sqlite3.connect(backup)
                target = sqlite3.connect(target_path)
                try:
                    source.backup(target)
                finally:
                    source.close()
                    target.close()
            durable_text(self.app / '.release-commit', journal['old_sha'] + '\n', 0o644)
            # Persist restoration BEFORE exposing the old application again.
            journal['rollback_restored'] = True
            atomic_json(path, journal)
        self.services.start(only_missing=True)
        self.services.healthy(journal['old_sha'], legacy=legacy, maintenance=True)
        (self.app / 'backend/.deployment-maintenance').unlink(missing_ok=True)
        if path.exists():
            path.unlink()
            sync_directory(self.state)
        sync_directory(self.app / 'backend')
        self.status('rolled_back', journal['candidate'])

    def prune(self):
        active = (self.base / 'current').resolve()
        releases = sorted((p for p in (self.base / 'releases').iterdir() if SHA.fullmatch(p.name) and p.is_dir() and not p.is_symlink()), key=lambda p: p.stat().st_mtime, reverse=True)
        for release in releases[5:]:
            if release.resolve() != active:
                shutil.rmtree(release)
        backups = self.state / 'backups'
        if backups.exists():
            snapshots = sorted((p for p in backups.iterdir() if re.fullmatch(r'\d{8}T\d{6}-[a-f0-9]{12}', p.name) and p.is_dir() and not p.is_symlink()), reverse=True)
            for snapshot in snapshots[10:]:
                shutil.rmtree(snapshot)

    def check_once(self):
        self.recover()
        if (self.state / 'paused').exists():
            self.status('paused')
            return
        try:
            release = get_json('https://api.github.com/repos/' + REPOSITORY + '/releases/latest')
        except urllib.error.HTTPError as error:
            if error.code == 404:
                self.status('waiting_for_release')
                return
            raise
        tag = release.get('tag_name', '')
        sha = tag.removeprefix('employee-')
        if not tag.startswith('employee-') or not SHA.fullmatch(sha) or release.get('draft') or release.get('prerelease'):
            raise DeployError('Latest release is not an employee production release')
        if (self.app / '.release-commit').read_text().strip() == sha:
            self.status('up_to_date', sha)
            return
        failed = self.state / ('failed-' + sha)
        if failed.exists():
            self.status('blocked', sha, 'Previous attempt failed; manual review/retry required')
            return
        repo = get_json('https://api.github.com/repos/' + REPOSITORY)
        if repo.get('id') != self.config['repository_id']:
            raise DeployError('Repository identity changed')
        if get_json('https://api.github.com/repos/' + REPOSITORY + '/commits/main').get('sha') != sha:
            self.status('waiting_for_current_main', sha)
            return
        self.status('downloading', sha)
        try:
            with tempfile.TemporaryDirectory(prefix='download-', dir=self.state) as directory:
                archive = Path(directory) / 'employee.tar.gz'
                bundle = Path(directory) / 'employee.sigstore.json'
                names = {a['name']: a for a in release.get('assets', [])}
                expected_names = {'employee-' + sha + '.tar.gz', 'employee-' + sha + '.sigstore.json'}
                if not expected_names <= names.keys():
                    raise DeployError('Release assets are incomplete')
                for name, target, limit in [('employee-' + sha + '.tar.gz', archive, 200 * 1024 ** 2),
                                             ('employee-' + sha + '.sigstore.json', bundle, 10 * 1024 ** 2)]:
                    asset = names[name]
                    if asset.get('size', limit + 1) > limit:
                        raise DeployError('Release asset is too large')
                    download(asset['browser_download_url'], target, limit)
                self.status('verifying', sha)
                command([self.config['gh'], 'attestation', 'verify', str(archive), '--bundle', str(bundle),
                         '--repo', REPOSITORY, '--signer-workflow', WORKFLOW,
                         '--source-ref', 'refs/heads/main', '--source-digest', sha,
                         '--deny-self-hosted-runners'], timeout=120)
                release_path = self.prepare(archive, sha)
            # Preparation has not stopped or modified the running application.
            if get_json('https://api.github.com/repos/' + REPOSITORY + '/commits/main').get('sha') != sha:
                shutil.rmtree(release_path)
                self.status('superseded', sha)
                return
            self.status('activating', sha)
            self.activate(release_path, sha)
        except (DeployError, tarfile.TarError, ValueError):
            failed.touch(mode=0o600)
            raise


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--once', action='store_true')
    parser.add_argument('--retry')
    parser.add_argument('--rollback')
    args = parser.parse_args()
    config_path = Path('/etc/rck-employee-autodeploy/config.json')
    if os.geteuid() != 0 or config_path.stat().st_uid != 0 or config_path.stat().st_mode & 0o022:
        raise SystemExit('Root-owned configuration and root execution required')
    config = json.loads(config_path.read_text())
    deployer = Deployer(config)
    lock = open(deployer.state / 'lock', 'a')
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    if args.retry or args.rollback:
        sha = args.retry or args.rollback
        if not SHA.fullmatch(sha):
            raise SystemExit('Full commit hash required')
        deployer.recover()
        release = deployer.base / 'releases' / sha
        if release.is_symlink():
            raise SystemExit('Unexpected release symlink')
        if args.retry:
            if (deployer.base / 'current').is_symlink() and (deployer.base / 'current').resolve() == release.resolve():
                raise SystemExit('Cannot remove the active release')
            if release.exists():
                shutil.rmtree(release)
            (deployer.state / ('failed-' + sha)).unlink(missing_ok=True)
            deployer.status('retry_queued', sha)
        else:
            manifest = json.loads((release / 'manifest.json').read_text())
            digest = hashlib.sha256((release / 'backend/prisma/schema.prisma').read_bytes()).hexdigest()
            if manifest.get('commit') != sha or digest != config['approved_schema_sha256']:
                raise SystemExit('Rollback identity/schema mismatch')
            deployer.activate(release, sha)
        return
    def interrupted(_sig, _frame):
        raise KeyboardInterrupt()
    signal.signal(signal.SIGTERM, interrupted)
    signal.signal(signal.SIGINT, interrupted)
    while True:
        try:
            deployer.check_once()
        except KeyboardInterrupt:
            return
        except Exception as error:
            print(type(error).__name__ + ': ' + str(error), flush=True)
            deployer.status('error', reason=str(error) if isinstance(error, DeployError) else 'System operation failed (errno %s); see service journal' % error.errno if isinstance(error, OSError) else 'Network or system operation failed; see service journal')
        if args.once:
            return
        time.sleep(120)

if __name__ == '__main__':
    main()
