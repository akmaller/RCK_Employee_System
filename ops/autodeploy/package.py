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

def run(args):
    subprocess.run(args, check=True, cwd=ROOT)


def copy_code(source, dest):
    shutil.copytree(source, dest, ignore=shutil.ignore_patterns('node_modules', 'uploads', 'data', '.env', '.git', '__pycache__'))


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
        shutil.copytree(ROOT / 'backend/node_modules/.prisma/client', backend / 'node_modules/.prisma/client', dirs_exist_ok=True)
        for name in ['dist', 'src', 'prisma', 'scripts']:
            copy_code(ROOT / 'backend' / name, backend / name)
        (backend / 'release.json').write_text(json.dumps({'commit': args.commit}) + '\n')
        for name in ['package.json', 'package-lock.json', 'vite.config.ts']:
            shutil.copy2(ROOT / 'ops/frontend-runtime' / name, frontend / name)
        run(['npm', 'ci', '--prefix', str(frontend), '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'])
        for name in ['dist', 'src']:
            copy_code(ROOT / 'frontend' / name, frontend / name)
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
