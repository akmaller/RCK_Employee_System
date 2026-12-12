import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
spec = importlib.util.spec_from_file_location('package_release', Path(__file__).resolve().parents[1] / 'package.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

class RuntimePackagingTests(unittest.TestCase):
    def test_openssl_1_engine_alone_cannot_be_published_to_openssl_3_server(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            client = root / 'node_modules/.prisma/client'
            client.mkdir(parents=True)
            (client / 'libquery_engine-debian-openssl-1.1.x.so.node').write_bytes(b'old engine')
            with self.assertRaisesRegex(RuntimeError, 'OpenSSL 3 engine missing'):
                m.check_production_engine(root)
            (client / m.PRODUCTION_ENGINE).write_bytes(b'production engine')
            m.check_production_engine(root)

    def test_optional_build_peers_are_removed_but_required_dependency_graph_is_preserved(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            def pkg(path, **data):
                path.mkdir(parents=True, exist_ok=True); (path / 'package.json').write_text(json.dumps(data))
            pkg(root, dependencies={'client': '1', 'http': '1'})
            modules = root / 'node_modules'
            pkg(modules / 'client', peerDependencies={'compiler': '*'}, peerDependenciesMeta={'compiler': {'optional': True}})
            pkg(modules / 'compiler', dependencies={'build-helper': '*'})
            pkg(modules / 'build-helper')
            pkg(modules / 'http', dependencies={'required-parser': '*'})
            pkg(modules / 'required-parser')
            (modules / '.prisma/client').mkdir(parents=True)
            (modules / '.bin').mkdir()
            (modules / '.bin/compiler').symlink_to('../compiler/bin.js')
            m.prune_build_only_peers(root)
            self.assertFalse((modules / 'compiler').exists())
            self.assertFalse((modules / 'build-helper').exists())
            self.assertTrue((modules / 'required-parser').exists())
            self.assertTrue((modules / '.prisma/client').exists())
            self.assertFalse((modules / '.bin/compiler').is_symlink())
    def test_missing_required_runtime_package_fails_packaging(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory); (root / 'node_modules').mkdir()
            (root / 'package.json').write_text(json.dumps({'dependencies': {'missing': '1'}}))
            with self.assertRaises(RuntimeError): m.prune_build_only_peers(root)
