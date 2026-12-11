#!/usr/bin/env python3
"""One-time repair of the interrupted initial legacy-layout activation."""
import json,os,subprocess,sys
from pathlib import Path
if os.geteuid()!=0:raise SystemExit('Root required')
source=Path(__file__).resolve().parent
# This pauses the poller, ensures the app is running, and preserves a CURRENT DB snapshot.
subprocess.run([sys.executable,str(source/'diagnose.py')],check=True)
from agent import atomic_json
app=Path('/www/wwwroot/pegawai_bimata')
transaction=Path('/var/lib/rck-employee-autodeploy/transaction.json')
if transaction.exists():
    journal=json.loads(transaction.read_text())
    physical_legacy=not (app/'backend/dist').is_symlink() and not (app/'frontend/dist').is_symlink()
    marker=(app/'.release-commit').read_text().strip()
    if physical_legacy and not journal.get('previous') and marker==journal.get('old_sha'):
        # Legacy code is already restored and serving. Preserve its current rows;
        # do not replay an older rollback snapshot on another readiness attempt.
        journal['rollback_restored']=True
        atomic_json(transaction,journal)
        print('Legacy runtime already restored; current database will be retained.')
subprocess.run([sys.executable,str(source/'install.py')],check=True)
print('CONTROLLER REPAIRED. The app remains available during release preparation.')
