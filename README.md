# Sistem Informasi Pegawai - RCK

A modern employee information system built with React, Material UI, Express, and Prisma. The platform centralises employee master data, contracts, salary slips, and attendance management for RCK's HR team with a focus on simplicity, security, and future extensibility.

## Fitur Utama

- **Autentikasi Admin** – Login aman dengan JWT, dukungan pengaturan kredensial lewat `.env`.
- **Manajemen Pegawai** – Formulir lengkap (data pribadi, keluarga, jabatan) dan tabel daftar pegawai dengan pencetakan kartu ID PDF.
- **Manajemen Jabatan** – CRUD jabatan beserta jumlah pegawai yang terkait.
- **Kontrak Kerja** – Pembuatan kontrak, penyimpanan di basis data, serta generator PDF sekali klik.
- **Slip Gaji Bulanan** – Catatan slip gaji, komponennya (lembur, bonus, potongan), dan ekspor PDF.
- **Absensi & Lembur** – Pencatatan manual kehadiran, status, jam lembur, serta filter rentang tanggal.
- **Tema Kustom** – Material UI bertema hitam–biru (palet sesuai permintaan) dengan tata letak dashboard modern.
- **Bulk Import/Export CSV** – Ekspor data pegawai ke CSV dan impor massal dengan format yang konsisten.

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
npm run db:init        # menerapkan migrasi SQL awal ke SQLite
npm run prisma:generate
npm run dev            # server jalan di http://localhost:4000
```

> **Catatan migrasi**: Perintah `npm run db:init` menggunakan SQLite CLI untuk menjalankan naskah `prisma/migrations/20241005000000_init/migration.sql`. Migrasi Prisma otomatis (`prisma migrate dev`) mengalami kendala di lingkungan ini, sehingga migrasi manual dipilih agar mudah direplikasi.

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

## Catatan Keamanan & Pengembangan Lanjutan

- Tambahkan refresh token / manajemen sesi bila diperlukan.
- Pertimbangkan mengganti SQLite ke PostgreSQL/MySQL—cukup ubah `DATABASE_URL` & jalankan migrasi baru.
- Implementasikan fitur export/import data massal (CSV) untuk payroll.
- Integrasikan dengan sistem absensi otomatis atau perangkat fingerprint.

## Lisensi

Proyek ini dibuat khusus untuk kebutuhan internal RCK. Silakan modifikasi sesuai kebutuhan organisasi.
