#!/usr/bin/env python3
"""CI-only packaging: never copy a checkout wholesale or include production data."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[2]
PRODUCTION_ENGINE = 'libquery_engine-debian-openssl-3.0.x.so.node'


def check_production_engine(backend):
    engine = Path(backend) / 'node_modules/.prisma/client' / PRODUCTION_ENGINE
    if not engine.is_file() or engine.stat().st_size == 0:
        raise RuntimeError('Production Prisma OpenSSL 3 engine missing; refusing to publish runtime')

def run(args):
    subprocess.run(args, check=True, cwd=ROOT)


def copy_code(source, dest):
    shutil.copytree(source, dest, ignore=shutil.ignore_patterns('node_modules', 'uploads', 'data', '.env', '.git', '__pycache__'))


def prune_build_only_peers(backend):
    """Keep the production dependency closure; optional compiler peers are not runtime dependencies."""
    backend = Path(backend).resolve()
    modules = backend / 'node_modules'
    required = set()
    queue = [backend]
    def locate(owner, name):
        current = owner
        while current == backend or current.is_relative_to(backend):
            candidate = current / 'node_modules' / name
            if (candidate / 'package.json').is_file():
                return candidate
            if current == backend:
                break
            current = current.parent
        return None
    while queue:
        owner = queue.pop()
        data = json.loads((owner / 'package.json').read_text())
        peers = {name: value for name, value in data.get('peerDependencies', {}).items()
                 if not data.get('peerDependenciesMeta', {}).get(name, {}).get('optional')}
        edges = {**data.get('dependencies', {}), **data.get('optionalDependencies', {}), **peers}
        for name in edges:
            package = locate(owner, name)
            optional = name in data.get('optionalDependencies', {})
            if package is None:
                if optional:
                    continue
                raise RuntimeError('Missing production dependency: ' + name)
            if package not in required:
                required.add(package)
                queue.append(package)
    def prune(directory):
        for path in list(directory.iterdir()):
            if path.name.startswith('.'):
                continue
            if path.name.startswith('@') and path.is_dir():
                for child in list(path.iterdir()):
                    if child not in required:
                        shutil.rmtree(child)
                    elif (child / 'node_modules').is_dir():
                        prune(child / 'node_modules')
                if not list(path.iterdir()):
                    path.rmdir()
            elif path.is_dir():
                if path not in required:
                    shutil.rmtree(path)
                elif (path / 'node_modules').is_dir():
                    prune(path / 'node_modules')
        binaries = directory / '.bin'
        if binaries.is_dir():
            for binary in binaries.iterdir():
                if binary.is_symlink() and not binary.exists():
                    binary.unlink()
    prune(modules)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('commit')
    parser.add_argument('--output', default='release-output')
    args = parser.parse_args()
    if not re.fullmatch(r'[a-f0-9]{40}', args.commit):
        raise SystemExit('Full source SHA required')
    if os.uname().sysname != 'Linux' or os.uname().machine != 'x86_64':
        raise SystemExit('Production artifacts must be built on Linux x64')
    output = ROOT / args.output
    output.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='employee-package-') as tmp:
        stage = Path(tmp)
        backend = stage / 'backend'
        frontend = stage / 'frontend'
        backend.mkdir(); frontend.mkdir()
        for name in ['package.json', 'package-lock.json']:
            shutil.copy2(ROOT / 'backend' / name, backend / name)
        run(['npm', 'ci', '--prefix', str(backend), '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'])
        prune_build_only_peers(backend)
        shutil.copytree(ROOT / 'backend/node_modules/.prisma/client', backend / 'node_modules/.prisma/client', dirs_exist_ok=True)
        check_production_engine(backend)
        for name in ['dist', 'src', 'prisma', 'scripts']:
            copy_code(ROOT / 'backend' / name, backend / name)
        (backend / 'release.json').write_text(json.dumps({'commit': args.commit}) + '\n')
        for name in ['package.json', 'package-lock.json', 'vite.config.ts']:
            shutil.copy2(ROOT / 'ops/frontend-runtime' / name, frontend / name)
        run(['npm', 'ci', '--prefix', str(frontend), '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'])
        for name in ['dist', 'src']:
            copy_code(ROOT / 'frontend' / name, frontend / name)
        shutil.copy2(ROOT / 'ops/frontend-runtime/server.mjs', frontend / 'src/runtime-server.mjs')
        schema = hashlib.sha256((backend / 'prisma/schema.prisma').read_bytes()).hexdigest()
        (stage / 'manifest.json').write_text(json.dumps({'version': 1, 'commit': args.commit,
            'repository': 'akmaller/RCK_Employee_System', 'platform': 'linux-x64', 'schema_sha256': schema}, indent=2) + '\n')
        for path in stage.rglob('*'):
            if path.name in ['.env', '.git'] or (path.is_file() and path.suffix in ['.db', '.sqlite', '.sqlite3']):
                raise SystemExit('Forbidden secret/database file in artifact: ' + str(path.relative_to(stage)))
        archive = output / ('employee-' + args.commit + '.tar.gz')
        with tarfile.open(archive, 'w:gz', compresslevel=6) as tar:
            for name in ['manifest.json', 'backend', 'frontend']:
                tar.add(stage / name, arcname=name)
        # Validate production entrypoints/native modules with synthetic data before publishing.
        run(['python3', str(ROOT / 'ops/autodeploy/smoke.py'), str(stage), args.commit])
        print('PACKAGED', archive.name, archive.stat().st_size)

if __name__ == '__main__':
    main()
