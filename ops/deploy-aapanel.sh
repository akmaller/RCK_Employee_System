#!/usr/bin/env bash
# Run as root. Stops only the two employee application services before pulling GitHub.
set -Eeuo pipefail
umask 077
[[ $(id -u) == 0 ]] || { echo 'Run this script as root.' >&2; exit 1; }
EXPECTED=${1:?Pass the full reviewed Git commit hash}
[[ $EXPECTED =~ ^[0-9a-f]{40}$ ]] || { echo 'Invalid commit hash'; exit 1; }
APP=/www/wwwroot/pegawai_bimata
REPO=/www/releases/rck-employee/repo
CACHE=/www/releases/rck-employee/npm-cache
SCRIPTS=/www/server/nodejs/vhost/scripts
BACKUP=/root/codex-backups/employee-$(date +%Y%m%d-%H%M%S)
NODEBIN=/www/server/nodejs/v22.19.0/bin
export PATH="$NODEBIN:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
export NODE_OPTIONS=--max-old-space-size=1024
[[ -f $APP/backend/.env && -f $SCRIPTS/Pegawai_Bimata_backend.sh && -f $SCRIPTS/Pegawai_Bimata_Front.sh ]]
for cmd in git rsync python3 runuser curl; do command -v "$cmd" >/dev/null; done
node -e 'let [a,b]=process.versions.node.split(".").map(Number);if(a<20||(a===20&&b<19)||(a===22&&b<12))process.exit(1)'
stop_services() {
  python3 - <<'PY'
import os,signal,subprocess,time,socket
roots=[]
for name,expected in [('Pegawai_Bimata_backend','backend'),('Pegawai_Bimata_Front','frontend')]:
    try:
        pid=int(open('/www/server/nodejs/vhost/pids/'+name+'.pid').read().strip())
        cwd=os.path.realpath('/proc/%s/cwd'%pid)
        if not os.path.exists('/proc/%s'%pid): continue
        if cwd!='/www/wwwroot/pegawai_bimata/'+expected: raise RuntimeError('Unexpected service process; refusing to stop '+name)
        roots.append(pid)
    except FileNotFoundError: pass
rows=[tuple(map(int,r.split())) for r in subprocess.check_output(['ps','-eo','pid=,ppid='],text=True).splitlines()]
allp=set(roots)
while True:
    children={p for p,parent in rows if parent in allp}
    if children<=allp: break
    allp|=children
for pid in allp:
    try: os.kill(pid,signal.SIGTERM)
    except ProcessLookupError: pass
for attempt in range(20):
    opened=[]
    for port in [4040,5173]:
        with socket.socket() as s:
            s.settimeout(.3)
            if s.connect_ex(('127.0.0.1',port))==0: opened.append(port)
    if not opened: print('Employee backend and frontend stopped.'); break
    time.sleep(1)
else: raise RuntimeError('Employee service ports still open; update aborted')
PY
}
start_services() {
  runuser -u www -- bash "$SCRIPTS/Pegawai_Bimata_backend.sh"
  runuser -u www -- bash "$SCRIPTS/Pegawai_Bimata_Front.sh"
}
verify_services() {
  python3 - <<'PY'
import time,urllib.request,urllib.error,json
for attempt in range(30):
    try:
        h=json.load(urllib.request.urlopen('http://127.0.0.1:4040/health',timeout=2))
        assert h['status']=='ok'
        assert urllib.request.urlopen('http://127.0.0.1:5173/',timeout=2).status==200
        req=urllib.request.Request('http://127.0.0.1/api/users',headers={'Host':'pegawai.kodekita.id'})
        try: urllib.request.urlopen(req,timeout=2); raise RuntimeError('User API unexpectedly allowed anonymous access')
        except urllib.error.HTTPError as e:
            assert e.code==401 and 'application/json' in e.headers.get('Content-Type','')
        print('Backend, frontend, and protected API verified.'); break
    except Exception:
        if attempt==29: raise
        time.sleep(1)
PY
}
STOPPED=0
SNAPSHOT=0
rollback() {
  code=$?
  trap - ERR
  set +e
  echo "Deployment failed. Restoring previous employee application." >&2
  if [[ $SNAPSHOT == 1 ]]; then
    stop_services
    rsync -a --delete "$BACKUP/site/" "$APP/"
  fi
  if [[ $STOPPED == 1 ]]; then start_services; verify_services; fi
  echo "Backup: $BACKUP" >&2
  exit "$code"
}
trap rollback ERR
mkdir -p "$BACKUP"
chmod 700 "$BACKUP"
# Flag before stopping so a partially stopped service is restarted on failure.
STOPPED=1
stop_services
mkdir "$BACKUP/site"
cp -a "$APP/." "$BACKUP/site/"
SNAPSHOT=1
# The production directory was originally uploaded without .git. Use a dedicated
# Git checkout and synchronize code/builds while preserving live .env/data/uploads.
mkdir -p "$(dirname "$REPO")"
chmod 755 /www/releases "$(dirname "$REPO")"
if [[ ! -d $REPO/.git ]]; then
  mkdir -p "$REPO"
  chown www:www "$REPO"
  runuser -u www -- git clone --branch main https://github.com/akmaller/RCK_Employee_System.git "$REPO"
fi
[[ $(runuser -u www -- git -C "$REPO" remote get-url origin) == https://github.com/akmaller/RCK_Employee_System.git ]]
[[ -z $(runuser -u www -- git -C "$REPO" status --porcelain) ]]
runuser -u www -- git -C "$REPO" pull --ff-only origin main
[[ $(runuser -u www -- git -C "$REPO" rev-parse HEAD) == "$EXPECTED" ]]
# Build sequentially to limit memory usage on this server.
install -d -m 700 -o www -g www "$CACHE"
runuser -u www -- env PATH="$PATH" NODE_OPTIONS="$NODE_OPTIONS" npm_config_cache="$CACHE" npm --prefix "$REPO/backend" ci --no-audit --no-fund
runuser -u www -- env PATH="$PATH" NODE_OPTIONS="$NODE_OPTIONS" npm_config_cache="$CACHE" npm --prefix "$REPO/backend" run build
runuser -u www -- env PATH="$PATH" NODE_OPTIONS="$NODE_OPTIONS" npm_config_cache="$CACHE" npm --prefix "$REPO/frontend" ci --no-audit --no-fund
runuser -u www -- env PATH="$PATH" NODE_OPTIONS="$NODE_OPTIONS" npm_config_cache="$CACHE" npm --prefix "$REPO/frontend" run build
for part in backend/src frontend/src backend/dist frontend/dist backend/node_modules frontend/node_modules; do
  mkdir -p "$APP/$part"
  rsync -a --delete --exclude uploads/ "$REPO/$part/" "$APP/$part/"
done
for part in backend/prisma backend/scripts frontend/public; do
  mkdir -p "$APP/$part"
  rsync -a "$REPO/$part/" "$APP/$part/"
done
for part in backend/package.json backend/package-lock.json backend/tsconfig.json frontend/package.json frontend/package-lock.json frontend/vite.config.ts frontend/tsconfig.json frontend/tsconfig.app.json frontend/tsconfig.node.json frontend/index.html; do
  cp -p "$REPO/$part" "$APP/$part"
  chown www:www "$APP/$part"
done
runuser -u www -- env PATH="$PATH" npm_config_cache="$CACHE" bash -c 'cd /www/wwwroot/pegawai_bimata/backend && npm run db:migrate-users'
python3 - <<'PY'
import sqlite3
c=sqlite3.connect('file:/www/wwwroot/pegawai_bimata/backend/data/rck_employee_system.db?mode=ro',uri=True)
assert c.execute('PRAGMA quick_check').fetchone()[0]=='ok'
print('SQLite integrity: ok; employee rows:',c.execute('SELECT COUNT(*) FROM Employee').fetchone()[0])
c.close()
PY
start_services
verify_services
printf '%s\n' "$EXPECTED" > "$APP/.release-commit"
chmod 644 "$APP/.release-commit"
trap - ERR
echo "DEPLOYED $EXPECTED"
echo "BACKUP $BACKUP"
