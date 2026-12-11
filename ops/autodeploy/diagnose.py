#!/usr/bin/env python3
"""Pause only the updater, preserve current data, export bounded deployment diagnostics."""
from pathlib import Path
import json,os,pwd,sqlite3,socket,subprocess,time
if os.geteuid()!=0:raise SystemExit('Root required')
subprocess.run(['systemctl','stop','rck-employee-autodeploy.service'],check=True)
app=Path('/www/wwwroot/pegawai_bimata')
for port,name in [(4040,'Pegawai_Bimata_backend'),(5173,'Pegawai_Bimata_Front')]:
    with socket.socket() as s:
        s.settimeout(1); running=s.connect_ex(('127.0.0.1',port))==0
    if not running:
        subprocess.run(['runuser','-u','www','--','bash','/www/server/nodejs/vhost/scripts/'+name+'.sh'],check=True)
state=Path('/var/lib/rck-employee-autodeploy')
backup=state/('repair-snapshot-'+time.strftime('%Y%m%dT%H%M%S')+'.db')
a=sqlite3.connect((app/'backend/data/rck_employee_system.db').as_uri()+'?mode=ro',uri=True);b=sqlite3.connect(backup)
a.backup(b);a.close();b.close();backup.chmod(0o600)
transaction=state/'transaction.json'
report={'transaction':json.loads(transaction.read_text()) if transaction.exists() else None,
        'database_snapshot':str(backup),'active':(app/'.release-commit').read_text().strip(),
        'backend_dist_is_symlink':(app/'backend/dist').is_symlink(),
        'frontend_dist_is_symlink':(app/'frontend/dist').is_symlink(),
        'unit_log':subprocess.check_output(['journalctl','-u','rck-employee-autodeploy.service','-n','70','--no-pager'],text=True)}
output=Path('/home/codex-agent/employee-autodeploy/diagnostics.json')
output.write_text(json.dumps(report,indent=2));owner=pwd.getpwnam('codex-agent');os.chown(output,owner.pw_uid,owner.pw_gid);output.chmod(0o600)
print('UPDATER PAUSED. Current database snapshot preserved. Diagnostic report is ready.')
