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
