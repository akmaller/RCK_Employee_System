import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import sqlite3
import tarfile
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('agent', Path(__file__).resolve().parents[1] / 'agent.py')
a = importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)
OLD = 'a' * 40
NEW = 'b' * 40
NEXT = 'c' * 40

class Services:
    def __init__(self):
        self.calls = []
        self.fail = None
    def stop(self):
        self.calls.append('stop')
    def start(self, only_missing=False):
        self.calls.append('start')
    def healthy(self, sha, legacy=False, maintenance=False):
        self.calls.append(('healthy', sha, legacy, maintenance))
        if sha == self.fail:
            raise a.DeployError('Synthetic failed health check')

class DeploymentTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name).resolve()
        self.app = self.root / 'app'
        for component, names in a.BINDINGS.items():
            (self.app / component).mkdir(parents=True)
            for name in names:
                p = self.app / component / name
                if '.' in name:
                    p.write_text('old')
                else:
                    p.mkdir()
                    (p / 'old.txt').write_text('old-runtime')
        (self.app / 'backend/data').mkdir()
        (self.app / 'backend/uploads').mkdir()
        (self.app / 'backend/.env').write_text('DO_NOT_PUBLISH=synthetic-private-value')
        (self.app / '.release-commit').write_text(OLD + '\n')
        self.schema = b'datasource db { provider = "sqlite" }'
        self.config = {'app': str(self.app), 'base': str(self.root / 'base'), 'state': str(self.root / 'state'),
            'database': str(self.app / 'backend/data/database.db'),
            'approved_schema_sha256': hashlib.sha256(self.schema).hexdigest(), 'www_gid': os.getgid()}
        c = sqlite3.connect(self.config['database'])
        c.execute('CREATE TABLE sample (value INTEGER)')
        c.execute('INSERT INTO sample VALUES (1)'); c.commit(); c.close()
        self.services = Services()
        self.deployer = a.Deployer(self.config, self.services)
    def tearDown(self):
        self.tmp.cleanup()
    def package(self, sha=NEW, schema=None):
        schema = schema or self.schema
        files = {
            'manifest.json': json.dumps({'version': 1, 'commit': sha, 'repository': a.REPOSITORY, 'platform': 'linux-x64', 'schema_sha256': hashlib.sha256(schema).hexdigest()}).encode(),
            'backend/prisma/schema.prisma': schema,
            'backend/release.json': json.dumps({'commit': sha}).encode(),
            'backend/dist/index.js': b'// compiled backend',
            'backend/node_modules/@prisma/client/package.json': b'{}',
            'backend/node_modules/.prisma/client/index.js': b'// client',
            'frontend/dist/index.html': b'<div id="root"></div>',
            'frontend/node_modules/vite/package.json': b'{}',
        }
        for component, names in a.BINDINGS.items():
            for name in names:
                if '.' in name:
                    files.setdefault(component + '/' + name, b'{}')
                else:
                    files.setdefault(component + '/' + name + '/placeholder.txt', b'not-secret')
        path = self.root / (sha + '.tar.gz')
        with tarfile.open(path, 'w:gz') as tar:
            for name, data in files.items():
                info = tarfile.TarInfo(name); info.size = len(data); info.mode = 0o644
                tar.addfile(info, io.BytesIO(data))
        return path
    def value(self):
        c = sqlite3.connect(self.config['database'])
        result = c.execute('SELECT value FROM sample').fetchone()[0]; c.close(); return result
    def test_prepare_keeps_old_application_running_and_preserves_runtime_data(self):
        release = self.deployer.prepare(self.package(), NEW)
        self.assertEqual(self.services.calls, [])
        self.assertEqual((self.app / 'backend/.env').read_text(), 'DO_NOT_PUBLISH=synthetic-private-value')
        self.assertTrue((release / 'backend/data').is_symlink())
        self.assertEqual((release / 'backend/data').resolve(), self.app / 'backend/data')
    def test_schema_change_is_blocked_before_stopping_services(self):
        with self.assertRaisesRegex(a.DeployError, 'schema changed'):
            self.deployer.prepare(self.package(schema=b'new schema'), NEW)
        self.assertEqual(self.services.calls, [])
        self.assertEqual(self.value(), 1)
    def test_initial_atomic_activation_keeps_legacy_dependency_directories(self):
        inode = (self.app / 'backend/node_modules').stat().st_ino
        release = self.deployer.prepare(self.package(), NEW)
        self.deployer.activate(release, NEW)
        self.assertEqual((self.app / '.release-commit').read_text().strip(), NEW)
        self.assertTrue((self.app / 'backend/dist').is_symlink())
        legacy = next((self.deployer.base / 'legacy').glob('initial-' + OLD + '-*'))
        self.assertEqual((legacy / 'backend/node_modules').stat().st_ino, inode)
        self.assertFalse((self.app / 'backend/.deployment-maintenance').exists())
        self.assertFalse((self.deployer.state / 'transaction.json').exists())
    def test_failed_first_release_restores_original_paths_and_database(self):
        release = self.deployer.prepare(self.package(), NEW)
        self.services.fail = NEW
        original_start = self.services.start
        def changed_start(**kwargs):
            original_start(**kwargs)
            if self.services.calls.count('start') == 1:
                c = sqlite3.connect(self.config['database']); c.execute('UPDATE sample SET value=99'); c.commit(); c.close()
        self.services.start = changed_start
        with self.assertRaises(a.DeployError):
            self.deployer.activate(release, NEW)
        self.assertFalse((self.app / 'backend/dist').is_symlink())
        self.assertEqual((self.app / 'backend/dist/old.txt').read_text(), 'old-runtime')
        self.assertEqual((self.app / '.release-commit').read_text().strip(), OLD)
        self.assertEqual(self.value(), 1)
        self.assertFalse((self.app / 'backend/.deployment-maintenance').exists())
    def test_failed_subsequent_release_switches_back_to_previous_verified_release(self):
        release = self.deployer.prepare(self.package(), NEW)
        self.deployer.activate(release, NEW)
        next_release = self.deployer.prepare(self.package(NEXT), NEXT)
        self.services.fail = NEXT
        with self.assertRaises(a.DeployError):
            self.deployer.activate(next_release, NEXT)
        self.assertEqual((self.deployer.base / 'current').resolve(), release)
        self.assertEqual((self.app / '.release-commit').read_text().strip(), NEW)
        self.assertEqual(self.value(), 1)
    def test_incomplete_backup_is_not_restored(self):
        release = self.deployer.prepare(self.package(), NEW)
        def broken_backup(path):
            path.write_bytes(b'corrupt incomplete backup')
            raise a.DeployError('Synthetic backup failure')
        with patch.object(self.deployer, 'backup_database', broken_backup):
            with self.assertRaises(a.DeployError):
                self.deployer.activate(release, NEW)
        self.assertEqual(self.value(), 1)
        self.assertEqual((self.app / '.release-commit').read_text().strip(), OLD)
    def network_fixture(self, sha=NEW):
        self.config['gh'] = '/trusted/gh'
        self.config['repository_id'] = 42
        tag = 'employee-' + sha
        release = {'tag_name': tag, 'draft': False, 'prerelease': False,
            'assets': [{'name': tag + suffix, 'size': 100, 'browser_download_url': 'https://github.com/' + a.REPOSITORY + '/releases/download/' + tag + '/file' + suffix} for suffix in ['.tar.gz', '.sigstore.json']]}
        archive = self.package(sha)
        def fetch(url, target, limit):
            if str(target).endswith('.tar.gz'):
                import shutil; shutil.copyfile(archive, target)
            else: target.write_text('{}')
        return release, fetch
    def test_failed_provenance_verification_never_stops_application(self):
        release, fetch = self.network_fixture()
        with patch.object(a, 'get_json', side_effect=[release, {'id': 42}, {'sha': NEW}]), patch.object(a, 'download', side_effect=fetch), patch.object(a, 'command', side_effect=a.DeployError('Signature rejected')) as verify:
            with self.assertRaises(a.DeployError): self.deployer.check_once()
        self.assertEqual(self.services.calls, [])
        args = verify.call_args.args[0]
        self.assertIn('--deny-self-hosted-runners', args)
        self.assertEqual(args[args.index('--source-digest') + 1], NEW)
        self.assertEqual(args[args.index('--source-ref') + 1], 'refs/heads/main')
        self.assertTrue((self.deployer.state / ('failed-' + NEW)).exists())
    def test_branch_moving_during_preparation_does_not_activate_stale_artifact(self):
        release, fetch = self.network_fixture()
        with patch.object(a, 'get_json', side_effect=[release, {'id': 42}, {'sha': NEW}, {'sha': NEXT}]), patch.object(a, 'download', side_effect=fetch), patch.object(a, 'command', return_value='verified'):
            self.deployer.check_once()
        self.assertEqual(self.services.calls, [])
        self.assertEqual((self.app / '.release-commit').read_text().strip(), OLD)
    def test_transient_download_error_is_retried_without_blocking_commit(self):
        release, fetch = self.network_fixture()
        with patch.object(a, 'get_json', side_effect=[release, {'id': 42}, {'sha': NEW}]), patch.object(a, 'download', side_effect=a.urllib.error.URLError('temporary')):
            with self.assertRaises(a.urllib.error.URLError): self.deployer.check_once()
        self.assertEqual(self.services.calls, [])
        self.assertFalse((self.deployer.state / ('failed-' + NEW)).exists())
    def test_orphaned_maintenance_after_committed_release_is_recovered(self):
        release = self.deployer.prepare(self.package(), NEW)
        self.deployer.activate(release, NEW)
        (self.app / 'backend/.deployment-maintenance').touch()
        self.deployer.recover()
        self.assertFalse((self.app / 'backend/.deployment-maintenance').exists())
        self.assertEqual((self.app / '.release-commit').read_text().strip(), NEW)
    def test_early_legacy_failure_does_not_restore_a_stale_database(self):
        backup=self.root/'before.db';self.deployer.backup_database(backup)
        c=sqlite3.connect(self.config['database']);c.execute('UPDATE sample SET value=7');c.commit();c.close()
        journal={'candidate':NEW,'previous':None,'old_sha':OLD,'database_backup':str(backup),'legacy_moves':[],'phase':'stopping','backup_complete':True}
        self.deployer.recover(journal)
        self.assertEqual(self.value(),7)
        self.assertTrue(self.services.calls[-1][2])
    def test_recovery_retry_never_replays_database_restoration_after_old_app_started(self):
        release=self.deployer.prepare(self.package(),NEW)
        failures={NEW:10,OLD:1}
        original=self.services.healthy
        def intermittent(sha,**kwargs):
            if failures.get(sha,0)>0:
                failures[sha]-=1;raise a.DeployError('Synthetic readiness failure')
            return original(sha,**kwargs)
        self.services.healthy=intermittent
        with self.assertRaises(a.DeployError):self.deployer.activate(release,NEW)
        journal=json.loads((self.deployer.state/'transaction.json').read_text())
        self.assertTrue(journal['rollback_restored'])
        c=sqlite3.connect(self.config['database']);c.execute('UPDATE sample SET value=9');c.commit();c.close()
        stops=self.services.calls.count('stop')
        self.deployer.recover()
        self.assertEqual(self.value(),9)
        self.assertEqual(self.services.calls.count('stop'),stops)
        self.assertFalse((self.deployer.state/'transaction.json').exists())
    def test_retention_never_removes_active_or_legacy_release(self):
        release = self.deployer.prepare(self.package(), NEW)
        self.deployer.activate(release, NEW)
        for i in range(8):
            p = self.deployer.base / 'releases' / ('%040x' % i)
            p.mkdir()
        self.deployer.prune()
        self.assertTrue(release.is_dir())
        self.assertTrue(list((self.deployer.base / 'legacy').glob('initial-' + OLD + '-*')))

class ArchiveTests(unittest.TestCase):
    def check_bad(self, entries):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory); archive = root / 'test.tar.gz'; dest = root / 'dest'; dest.mkdir()
            with tarfile.open(archive, 'w:gz') as tar:
                for name, kind, target in entries:
                    m = tarfile.TarInfo(name); m.mode = 0o755
                    if kind == 'link': m.type = tarfile.SYMTYPE; m.linkname = target
                    elif kind == 'hard': m.type = tarfile.LNKTYPE; m.linkname = target
                    else: m.size = 1
                    tar.addfile(m, io.BytesIO(b'x') if m.isfile() else None)
            with self.assertRaises((a.DeployError, ValueError)):
                a.safe_extract(archive, dest)
    def test_path_traversal(self): self.check_bad([('../escape', 'file', None)])
    def test_absolute_path(self): self.check_bad([('/tmp/escape', 'file', None)])
    def test_secrets(self): self.check_bad([('backend/.env', 'file', None)])
    def test_database_directory(self): self.check_bad([('backend/data/private.db', 'file', None)])
    def test_escaping_symlink(self): self.check_bad([('backend/link', 'link', '../../outside')])
    def test_writing_through_internal_symlink(self): self.check_bad([('backend/link', 'link', 'target'), ('backend/link/file', 'file', None)])
    def test_hardlink(self): self.check_bad([('backend/link', 'hard', 'backend/target')])
    def test_escaping_symlink_chain(self): self.check_bad([('backend/foo', 'link', '.'), ('backend/link', 'link', 'foo/../../outside')])

if __name__ == '__main__': unittest.main()
