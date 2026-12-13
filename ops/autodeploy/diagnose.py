#!/usr/bin/env python3
"""Pause only the updater, preserve current data, export bounded deployment diagnostics."""
from pathlib import Path
import json,os,pwd,re,sqlite3,socket,subprocess,time
if os.geteuid()!=0:raise SystemExit('Root required')
def journal(*args):
    result = subprocess.run(['journalctl', *args, '--no-pager'], capture_output=True, text=True)
    # journalctl returns 1 when --grep has no matches. That is a valid empty report.
    if result.returncode not in (0, 1):
        raise subprocess.CalledProcessError(result.returncode, result.args, result.stdout, result.stderr)
    return result.stdout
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
        'unit_log':journal('-u','rck-employee-autodeploy.service','--grep','Traceback|Error|failed|activating|rolled_back|verifying','-n','100')}
report['runtime_logs'] = {}
report['kernel_runtime_events'] = journal(
    '-k', '--since', '30 minutes ago', '--grep', 'oom|Out of memory|Killed process', '-n', '30')
for name in ['Pegawai_Bimata_backend', 'Pegawai_Bimata_Front']:
    log = Path('/www/wwwlogs/nodejs') / (name + '.log')
    if log.is_file():
        # Health checks and public request traffic can bury the actual startup
        # exception by the time an operator exports diagnostics the next day.
        lines = subprocess.check_output(['tail', '-n', '50000', str(log)], text=True).splitlines()
        startup = [line for line in lines if not re.match(r'^(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD) /', line)]
        report['runtime_logs'][name] = '\n'.join(startup[-220:])
output=Path('/home/codex-agent/employee-autodeploy/diagnostics.json')
output.write_text(json.dumps(report,indent=2));owner=pwd.getpwnam('codex-agent');os.chown(output,owner.pw_uid,owner.pw_gid);output.chmod(0o600)
print('UPDATER PAUSED. Current database snapshot preserved. Diagnostic report is ready.')
