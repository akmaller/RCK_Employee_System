# Pembaruan otomatis aplikasi pegawai

Alur produksi: push `main` → pengujian GitHub Actions → build Linux x64 → paket runtime dan bukti asal build → GitHub Release lengkap → server memeriksa setiap 120 detik → persiapan sambil versi lama tetap hidup → backup SQLite → penghentian singkat dua service aaPanel → pergantian pointer rilis → readiness → buka kembali API.

Build menggunakan Ubuntu 24.04 dengan Node 22.19.0 seperti runtime aaPanel. Paket wajib memuat engine Prisma `debian-openssl-3.0.x` untuk server produksi; smoke test memuat engine tersebut secara eksplisit dengan database sintetis. Paket yang hanya berisi engine OpenSSL 1.1 ditolak sebelum diterbitkan. Skema database tidak diubah untuk penyesuaian engine ini.

Tidak ada koneksi SSH masuk dari GitHub, private key server di GitHub, webhook publik, runner GitHub di server, build di produksi, atau penyalinan penuh dependency saat pergantian versi. Pemeriksaan paket mengikat repository, commit `main`, workflow penerbit, runner GitHub, serta hash artifact melalui `gh attestation verify`. Action pihak ketiga dipasang dengan commit hash. Repo publik ini memungkinkan server mengunduh rilis dan bukti tanpa token GitHub.

## Batas keselamatan

- Pemilik akses tulis ke `main` tetap merupakan pihak yang dipercaya menerbitkan kode aplikasi. CI harus lulus sebelum paket diterbitkan. PR juga menjalankan build/test tetapi tidak menerbitkan paket produksi.
- Pengendali root dipasang satu kali di `/usr/local/lib/rck-employee-autodeploy`; perubahan `ops/` di GitHub tidak otomatis mengganti pengendali root. Paket aplikasi dijalankan sebagai `www` melalui dua script aaPanel yang sudah ada. Akun SSH `codex-agent` tetap tanpa sudo.
- `.env`, database, dan unggahan tetap berada di folder aplikasi. Paket tidak boleh membawa data/secrets, path traversal, hardlink, device, atau symlink yang keluar dari rilis. Kode rilis milik root dan hanya dapat dibaca oleh runtime `www`.
- Hash `schema.prisma` harus sama dengan hash yang disetujui saat instalasi. Perubahan skema ditahan sebelum service dihentikan. Migrasi baru perlu backup, pemeriksaan, dan pemasangan manual; jangan mengganti hash persetujuan untuk melewati pemeriksaan tanpa menerapkan migrasi yang benar.
- API ditutup sementara selama aktivasi dan uji readiness agar tidak ada transaksi pengguna yang terbuang ketika rollback memulihkan snapshot SQLite. Health memeriksa database, commit worker, frontend, asset JavaScript, dan perlindungan endpoint user.
- Ada lock tunggal, journal transaksi yang disimpan ke disk, pemulihan setelah interupsi, backup database tervalidasi, dan rollback otomatis. Kandidat yang gagal kebijakan/readiness ditahan agar tidak membuat restart berulang. Gangguan unduh jaringan dicoba lagi pada pemeriksaan berikutnya.
- Lima rilis runtime terbaru dan sepuluh snapshot database disimpan; rilis aktif serta backup legacy awal dipertahankan. Backup/salinan manual yang sudah ada tidak dihapus. Root dapat memeriksa journal dan melakukan rollback manual ke rilis terverifikasi yang masih tersimpan.
- Gate audit menolak temuan dependency **critical**. Temuan tingkat lain masih dapat ada; pipeline ini bukan audit menyeluruh atas keamanan aplikasi atau server.

## Pemasangan satu kali

Jalankan `install.py` dari direktori yang juga berisi `agent.py` dan `employee-autodeploy.service`, sebagai root. Installer memverifikasi Ubuntu/Linux x86_64, Node aaPanel, path SQLite, kolom keamanan user, serta integritas database. GitHub CLI resmi 2.107.0 diverifikasi dengan SHA-256 yang terkunci. Installer tidak menghentikan aplikasi; persiapan rilis pertama berlangsung di latar belakang.

```sh
sudo python3 /home/codex-agent/employee-autodeploy/install.py
```

Service `rck-employee-autodeploy.service` aktif saat boot. Installer melindungi binding kode aplikasi, tetapi mempertahankan izin tulis data, unggahan, dan folder temporer. Service menggunakan pembatasan filesystem systemd; `KillMode=process` menjaga service aplikasi tetap hidup jika poller dihentikan. Pemasangan aaPanel tetap memakai nama dan port yang sama: backend `4040`, frontend `5173`. Frontend menjalankan server statis Node/sirv melalui perintah aaPanel `npm run preview`, dengan binding loopback, validasi Host, SPA fallback, dan kegagalan eksplisit bila port sudah digunakan. Runtime tidak bergantung pada sesi terminal. Dependency Vite dipertahankan agar pemeriksaan paket pengendali root yang sudah terpasang tetap kompatibel.

Jangan menjalankan script deploy manual lama setelah symlink `current` terpasang. Script baru mengenali pengendali otomatis dan menolak alur lama.

## Status dan operasi

Status berikut dapat dibaca akun SSH biasa dan tidak berisi kredensial:

```sh
cat /www/wwwroot/pegawai_bimata/.autodeploy-status.json
cat /www/wwwroot/pegawai_bimata/.release-commit
```

Operasi root:

```sh
systemctl status rck-employee-autodeploy.service --no-pager
journalctl -u rck-employee-autodeploy.service -n 80 --no-pager
systemctl stop rck-employee-autodeploy.service   # pause; aplikasi tetap hidup
systemctl start rck-employee-autodeploy.service  # resume
```

Untuk mencoba ulang commit yang sudah diperiksa setelah kegagalan sementara:

```sh
systemctl stop rck-employee-autodeploy.service
python3 /usr/local/lib/rck-employee-autodeploy/agent.py --retry FULL_COMMIT_SHA
systemctl start rck-employee-autodeploy.service
```

Rollback manual ke rilis terverifikasi dengan skema sama:

```sh
systemctl stop rck-employee-autodeploy.service
python3 /usr/local/lib/rck-employee-autodeploy/agent.py --rollback FULL_PREVIOUS_COMMIT_SHA
# Biarkan poller berhenti sampai main diperbaiki agar versi yang dibatalkan tidak dipasang lagi.
```

Paket ada di `/www/wwwroot/pegawai_bimata/.deploy/releases/<sha>` dan pointer atomik `/www/wwwroot/pegawai_bimata/.deploy/current`. Snapshot database/journal privat berada di `/var/lib/rck-employee-autodeploy`. Versi awal sebelum pengendali dipasang disimpan lewat rename dalam folder `legacy`; rollback pemasangan pertama sudah ditangani otomatis bila aktivasi gagal.

Waktu total mengikuti antrean/build GitHub dan jaringan. Downtime tidak mencakup download, ekstraksi, atau build; durasinya bergantung pada shutdown, backup SQLite, startup, dan readiness. Klaim waktu nyata harus diperoleh dari uji rollout, bukan perkiraan.

Folder rilis dan binding kode berada di bawah satu mount writable aplikasi. Ini diperlukan agar rename tetap atomik di dalam sandbox systemd; pemeriksaan `st_dev` saja tidak cukup bila dua path dibuat menjadi bind mount terpisah.

Saat memperbaiki pengendali root, jeda penerbitan workflow sampai installer dan unit systemd yang baru terpasang. Setelah konfigurasi benar, aktifkan workflow kembali dan uji satu rilis penuh sebelum menyatakan otomatisasi aktif.

Pemulihan mencatat bahwa filesystem/database sudah dipulihkan sebelum aplikasi lama dinyalakan. Bila readiness lama belum lolos, percobaan berikutnya hanya memastikan service hidup dan mengulang pemeriksaan; snapshot database tidak diputar ulang. Kegagalan sebelum kode kandidat dijalankan tidak memerlukan pemulihan database.
