# Sistem Informasi Pegawai - RCK

A modern employee information system built with React, Material UI, Express, and Prisma. The platform centralises employee master data, contracts, salary slips, and attendance management for RCK's HR team with a focus on simplicity, security, and future extensibility.

## Fitur Utama

- **Autentikasi Admin** – Login aman dengan JWT, dukungan pengaturan kredensial lewat `.env`.
- **Manajemen Pegawai** – Formulir lengkap (data pribadi, keluarga, jabatan) dan tabel daftar pegawai dengan pencetakan kartu ID PDF.
- **Manajemen Jabatan** – CRUD jabatan beserta jumlah pegawai yang terkait.
- **Kontrak Kerja** – Pembuatan kontrak, penyimpanan di basis data, serta generator PDF sekali klik.
- **Slip Gaji Bulanan** – Catatan slip gaji, komponennya (lembur, bonus, potongan), dan ekspor PDF.
- **Payroll CSV** – Import / export massal slip gaji melalui template CSV untuk mempercepat proses payroll.
- **Absensi & Lembur** – Pencatatan manual kehadiran, status, jam lembur, serta filter rentang tanggal.
- **Tema Kustom** – Material UI bertema hitam–biru (palet sesuai permintaan) dengan tata letak dashboard modern.
- **Keamanan Sesi** – Refresh token berbasis cookie, rotasi otomatis, serta dukungan multi-sesi/logout aman.
- **Bulk Import/Export CSV** – Ekspor data pegawai ke CSV dan impor massal dengan format yang konsisten.
- **Multi Database Ready** – Gunakan SQLite (default) atau alihkan ke PostgreSQL/MySQL cukup dengan mengubah `.env`.

## Teknologi

- **Frontend**: React + Vite, TypeScript, Material UI 6, React Router, TanStack Query, React Hook Form, jsPDF.
- **Backend**: Express.js, Prisma ORM, SQLite (konfigurasi supaya mudah diganti ke database lain), JWT auth.
- **Tools**: Zod validation, bcrypt, helmet, cors.

## Prasyarat

- Node.js 20.19+ **atau** 22.12+ (Vite menolak Node 22.11; harap upgrade jika diperlukan).
- npm 9+.
- SQLite CLI (tersedia default di macOS/Linux; untuk Windows gunakan `choco install sqlite`).

## Struktur Proyek

```
RCK_Employee_System/
├─ backend/        # Server Express + Prisma
├─ frontend/       # Aplikasi React / Material UI
├─ data/           # Basis data SQLite (dibuat saat inisialisasi)
├─ prisma/         # Naskah migrasi SQL manual
└─ README.md
```

## Setup & Menjalankan

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env   # sesuaikan PORT, JWT_SECRET, dsb bila perlu
npm run db:init        # menerapkan seluruh migrasi SQLite (skip bila memakai Postgres/MySQL)
npm run prisma:generate
npm run db:migrate-users
npm run dev            # server jalan di http://localhost:4000
```

> **Catatan migrasi**: `npm run db:init` akan mengeksekusi setiap `migration.sql` SQLite secara berurutan. Jika memakai PostgreSQL/MySQL, langsung jalankan `npx prisma db push` (atau `prisma migrate deploy`) setelah mengubah `DATABASE_PROVIDER` dan `DATABASE_URL`.

Server otomatis membuat akun admin awal dengan kredensial dari variabel lingkungan (`ADMIN_DEFAULT_USERNAME`, `ADMIN_DEFAULT_PASSWORD`).

#### Import/Export CSV Pegawai

- **Export**: `GET /api/employees/export` menghasilkan berkas CSV (`Content-Type: text/csv`) berisi seluruh data pegawai.
- **Import**: `POST /api/employees/import` dengan `multipart/form-data` field `file` yang berisi CSV sesuai format. Endpoint akan membuat jabatan baru otomatis jika kolom `positionTitle` diisi dan belum ada di database.

Contoh pemanggilan:

```bash
# Export dan simpan ke file
curl -H "Authorization: Bearer <TOKEN>" \
  http://localhost:4000/api/employees/export \
  -o employees-export.csv

# Import dari CSV contoh
curl -H "Authorization: Bearer <TOKEN>" \
  -F "file=@backend/examples/employees_sample.csv" \
  http://localhost:4000/api/employees/import
```

Contoh berkas dapat dilihat di `backend/examples/employees_sample.csv`. Kolom `children` berformat JSON array (mis. `[{"name":"Anak 1","birthDate":"2015-01-01"}]`). Kolom `maritalStatus` wajib bernilai `SINGLE` atau `MARRIED`. Kolom jabatan tidak diperlukan saat import karena jabatan diatur melalui kontrak kerja; export tetap menyertakan informasi jabatan untuk referensi.

#### Import/Export CSV Slip Gaji

- **Export**: `GET /api/salary-slips/export?month=YYYY-MM` menghasilkan CSV slip gaji (dengan detail pegawai, periode, komponen, potongan, dan hasil perhitungan). Parameter `month` opsional, default seluruh data.
- **Import**: `POST /api/salary-slips/import` dengan `multipart/form-data` field `file`. Kolom yang dibaca antara lain `employeeId` atau `employeeNationalId`, `periodStart`, `periodEnd`, `baseSalary`, `allowances`, `overtimePay`, `bonuses`, `deductions`, `includeBpjsHealth`, `includeBpjsLabor`, `includeTax`, `components` (JSON array), dan `notes`.

Contoh pemanggilan:

```bash
# Export slip gaji bulan berjalan
curl -H "Authorization: Bearer <TOKEN>" \
  "http://localhost:4000/api/salary-slips/export?month=$(date +%Y-%m)" \
  -o salary-slips-export.csv

# Import slip gaji
curl -H "Authorization: Bearer <TOKEN>" \
  -F "file=@path/to/salary_slips.csv" \
  http://localhost:4000/api/salary-slips/import
```

Jika sebagian baris gagal diproses, endpoint merespons status HTTP `207 Multi-Status` disertai ringkasan baris yang gagal.

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env   # setel VITE_API_URL bila backend berbeda
npm run dev            # buka http://localhost:5173
```

Pastikan menjalankan dengan Node.js versi yang didukung (20.19+ / 22.12+). Jika menggunakan Node 22.11, Vite akan menampilkan peringatan untuk upgrade.

## Kredensial Default

- **Username**: `admin`
- **Password**: `admin123`

Ubah nilai tersebut di `.env` backend sebelum deploy produksi.

## Konfigurasi Lingkungan

| Berkas | Variabel | Deskripsi |
| --- | --- | --- |
| `backend/.env` | `PORT` | Port API (default `4000`). |
|  | `DATABASE_PROVIDER` | Jenis database Prisma (`sqlite` default, atau `postgresql` / `mysql`). |
|  | `DATABASE_URL` | Lokasi file SQLite atau connection string database lain. |
|  | `JWT_SECRET` | Rahasia untuk tanda tangan token JWT. **Wajib diganti** sebelum produksi. |
|  | `ADMIN_DEFAULT_USERNAME` / `ADMIN_DEFAULT_PASSWORD` | Kredensial admin awal yang dibuat saat bootstrap. |
|  | `CLIENT_ORIGIN` | Asal (schema + domain + port) yang diizinkan untuk CORS. Setel ke domain frontend produksi. |
|  | `SESSION_COOKIE_NAME` / `REFRESH_COOKIE_NAME` | Nama cookie akses & refresh token (opsional). |
|  | `ACCESS_TOKEN_TTL_MINUTES` / `REFRESH_TOKEN_TTL_DAYS` | Masa berlaku token akses (menit) dan refresh (hari). |
| `frontend/.env` | `VITE_API_URL` | Endpoint API backend, contoh `https://api.rck.co.id/api`. |

Contoh `.env.example` tersedia di masing-masing folder. Jangan commit berkas `.env`; entri baru di `.gitignore` sudah melindungi file sensitif ini.

## Deployment Produksi

1. **Persiapan Server**
   - Instal Node.js 20.19 LTS (atau ≥22.12) dan npm 9+.
   - Instal SQLite CLI jika tetap menggunakan SQLite (`sudo apt install sqlite3`).
   - Buat user non-root dan taruh repo di `/opt/rck-employee-system` (atau lokasi lain).

2. **Siapkan Variabel Lingkungan**
   - Salin `backend/.env.example` → `backend/.env`, ubah `JWT_SECRET`, kredensial admin, `CLIENT_ORIGIN`, serta set `DATABASE_PROVIDER` dan `DATABASE_URL` sesuai database produksi.
   - Salin `frontend/.env.example` → `frontend/.env`, set `VITE_API_URL` ke domain API produksi.

3. **Install Dependencies**
   ```bash
   cd backend
   npm ci
   mkdir -p data
   npm run prisma:generate
   npm run db:init   # untuk SQLite; jika memakai Postgres/MySQL jalankan: npx prisma db push
   npm run build

   cd ../frontend
   npm ci
   npm run build
   ```

   Untuk database selain SQLite:

   ```bash
   cd backend
   npx prisma db push
   ```

4. **Menjalankan Backend**
   - Jalankan `npm run start` di folder `backend` untuk mem-boot file hasil build (`dist/index.js`).
   - Gunakan prosesor daemon seperti `pm2` atau systemd:
     ```bash
     pm2 start dist/index.js --name rck-backend --cwd /opt/rck-employee-system/backend \
       --update-env
     pm2 save
     ```

5. **Melayani Frontend**
   - Folder `frontend/dist` berisi aset statis siap deploy.
   - Opsi cepat: `npm install --global serve && serve -s dist` (untuk testing).
   - Produksi: unggah isi `dist/` ke Nginx/Apache atau CDN. Contoh konfigurasi Nginx:
     ```
     server {
       listen 80;
       server_name app.rck.co.id;

       root /var/www/rck-employee-system/frontend/dist;
       index index.html;

       location / {
         try_files $uri $uri/ /index.html;
       }
     }
     ```

6. **Keamanan & Pemeliharaan**
   - Rotasi password admin pertama setelah login.
   - Jadwalkan backup berkala untuk file database SQLite (`backend/data/*.db`) atau gunakan PostgreSQL/MySQL untuk kebutuhan multi-user.
   - Pastikan firewall hanya membuka port yang diperlukan (contoh 80/443 untuk frontend, 4000 untuk API jika tidak berada di jaringan internal).

## Catatan Keamanan & Pengembangan Lanjutan

- Pantau rotasi refresh token dan bersihkan sesi kadaluwarsa secara berkala.
- Pertimbangkan mengganti SQLite ke PostgreSQL/MySQL—cukup ubah `DATABASE_PROVIDER` dan `DATABASE_URL`, lalu jalankan `prisma db push` atau migrasi.
- Optimalkan alur import CSV slip gaji (mis. validasi tambahan atau template terlampir) sesuai kebutuhan operasional.
- Integrasikan dengan sistem absensi otomatis atau perangkat fingerprint.

## Lisensi

Proyek ini dibuat khusus untuk kebutuhan internal RCK. Silakan modifikasi sesuai kebutuhan organisasi.

## Pengaturan User dan 2FA

Buka **Pengaturan → Pengaturan User**. Admin dapat membuat, mengubah, dan menghapus akun login. HRD dapat mengubah akun dan mengatur 2FA miliknya sendiri. Username dan email harus unik; email akun lama boleh kosong. Password baru minimal 10 karakter dan maksimal 72 byte.

Setiap perubahan akun meminta password user yang sedang login, ditambah kode 2FA jika aktif. Perubahan akun mencabut seluruh sesi target. Akun yang sedang dipakai tidak dapat dihapus dan admin terakhir tidak dapat dihapus atau diubah menjadi HRD. Penghapusan akun login mempertahankan data pegawai/kontrak; relasi penandatangan user menjadi kosong.

2FA menggunakan TOTP melalui aplikasi authenticator. Pindai QR atau masukkan kunci secara manual, lalu verifikasi kode sebelum aktivasi. Simpan delapan kode pemulihan yang ditampilkan sekali; setiap kode hanya bisa digunakan sekali. Aktivasi dan penonaktifan 2FA mengakhiri seluruh sesi sehingga user harus masuk kembali. Admin tidak dapat menonaktifkan faktor user lain melalui pengaturan user.

Secret TOTP disimpan dengan enkripsi AES-256-GCM. `TWO_FACTOR_ENCRYPTION_KEY` opsional; jika tidak diisi, kunci diturunkan dari `JWT_SECRET`. Pertahankan kunci tersebut selama 2FA masih digunakan dan sertakan konfigurasi rahasia dalam backup server yang terlindungi. Email digunakan sebagai informasi akun, bukan pengiriman OTP atau reset password.

Untuk database SQLite yang sudah berisi data, backup dahulu, hentikan backend, lalu jalankan `npm run db:migrate-users` dari folder `backend` setelah dependencies dan Prisma client diperbarui. Migrasi ini menambah kolom secara idempoten dan tidak mengulang migrasi historis. Jangan menjalankan `db:init` pada database produksi yang sudah ada.

Validasi lokal:

```sh
npm --prefix backend ci
npm --prefix backend run build
npm --prefix backend run test:security
npm --prefix frontend ci
npm --prefix frontend run build
cd frontend
npx playwright install chromium
npx playwright test tests/e2e/users.spec.ts
```

Pengujian keamanan membuat database sementara dan tidak menggunakan data produksi. Pengujian UI memakai respons API sintetis.

### Pembaruan aaPanel KodeKita

`ops/deploy-aapanel.sh <full-commit-hash>` dijalankan sebagai root untuk konfigurasi server yang sudah diverifikasi: `/www/wwwroot/pegawai_bimata`, service `Pegawai_Bimata_backend` dan `Pegawai_Bimata_Front`. Script menghentikan kedua service sebelum clone/pull GitHub, membuat backup kode/data/config di direktori root serta menyimpan dependency lama melalui pemindahan direktori, memverifikasi commit, membangun aplikasi, menerapkan migrasi tambahan, lalu memulai dan memeriksa service. Jika gagal, script mengembalikan snapshot sebelumnya.

Karena folder produksi awalnya tidak memiliki `.git`, checkout Git berada di `/www/releases/rck-employee/repo`. Script mempertahankan `.env`, database, dan unggahan produksi saat menyinkronkan kode/build. Konfigurasi reverse proxy aaPanel yang sudah diperbaiki tetap digunakan. Script tidak mengubah hak sudo akun SSH.

### Update otomatis dari main

Workflow `.github/workflows/employee-release.yml` menguji dan membangun paket Linux. Pengendali server menerima hanya paket rilis dengan provenance GitHub yang sesuai, menyiapkannya selama versi lama tetap aktif, lalu melakukan pergantian versi singkat dengan backup dan rollback. Perubahan skema database ditahan untuk migrasi yang diperiksa manual. Panduan pemasangan, batas keselamatan, status, pause, dan rollback ada di [ops/autodeploy/README.md](ops/autodeploy/README.md).
