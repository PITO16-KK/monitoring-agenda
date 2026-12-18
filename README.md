# RISET — Sistem Monitoring Agenda (Departemen Riset PT Pupuk Kujang)

Aplikasi kalender dan monitoring agenda kegiatan berbasis bagian untuk Departemen Riset PT Pupuk Kujang. Dibangun dengan **Next.js App Router + TypeScript + Tailwind CSS** dan terhubung ke **Google Spreadsheet** via Google Sheets API v4 (dengan fallback **Mode Mock Lokal** saat offline atau belum terhubung).

> Untuk panduan setup Google Service Account, struktur Spreadsheet, dan deployment Vercel, lihat [README_SETUP.md](README_SETUP.md).

---

## 1. Menjalankan Sistem Secara Lokal

Pastikan Node.js dan dependensi sudah terpasang, lalu jalankan:

```powershell
npm install
npm run dev
```

Buka **`http://localhost:3000`** di browser. Pengunjung yang belum login akan otomatis diarahkan ke halaman portal login (`/login`).

---

## 2. Daftar Akun Pegawai Terdaftar

Sistem memverifikasi akun berdasarkan **Email Pegawai** aktif yang terdaftar pada tab **`EMPLOYEES`** di Google Spreadsheet (atau data bawaan pada `src/lib/mock-data.ts` saat berjalan dalam Mode Mock Lokal).

Berikut daftar akun pegawai bawaan (*seed accounts*) yang aktif digunakan:

| ID Pegawai | Nama | Email Login | Bagian (`sectionId`) | Status |
| :--- | :--- | :--- | :--- | :--- |
| `emp-farhan` | **Farhan** | `farhan@pupuk-kujang.co.id` | Administrator (`sec-admin`) | Aktif |
| `emp-dina` | **Dina Pratiwi** | `dina.pratiwi@pupuk-kujang.co.id` | Administrator (`sec-admin`) | Aktif |
| `emp-tardi` | **Pak Tardi** | `tardi@pupuk-kujang.co.id` | Agrotech 1 (`sec-agro1`) | Aktif |
| `emp-hendra` | **Pak Hendra** | `hendra@pupuk-kujang.co.id` | Agrotech 1 (`sec-agro1`) | Aktif |
| `emp-nelen` | **Bu Nelen** | `nelen@pupuk-kujang.co.id` | Agrotech 2 (`sec-agro2`) | Aktif |
| `emp-rizky` | **Rizky Pratama** | `rizky.pratama@pupuk-kujang.co.id` | Agrotech 2 (`sec-agro2`) | Aktif |
| `emp-gunes` | **Pak Gunes** | `gunes@pupuk-kujang.co.id` | Resource (`sec-resource`) | Aktif |
| `emp-sinta` | **Sinta Maharani** | `sinta.maharani@pupuk-kujang.co.id` | Resource (`sec-resource`) | Aktif |

> **Catatan pengelolaan akun (Live Google Sheets):**
> - **Menambah pegawai baru:** tambahkan baris baru pada tab `EMPLOYEES` dengan kolom `id`, `name`, `email`, `sectionId` (sesuai `id` di tab `SECTIONS`), dan `isActive` = `TRUE`.
> - **Menonaktifkan akses:** ubah kolom `isActive` menjadi `FALSE` pada baris pegawai terkait.
> - **Uji penolakan akses:** masukkan email yang tidak terdaftar (misalnya `rahmat.eksternal@gmail.com`) di halaman login untuk melihat halaman **Akses belum tersedia**.

---

## 3. Panduan Penggunaan Sistem

### A. Masuk ke Portal (`/login`)
1. Buka aplikasi di browser (`http://localhost:3000`).
2. Masukkan alamat **Email Pegawai** yang terdaftar pada kolom input (contoh: `farhan@pupuk-kujang.co.id`), lalu klik **Masuk ke Portal**.
3. Sistem memverifikasi apakah email terdaftar dan berstatus aktif (`isActive = TRUE`):
   - **Berhasil:** cookie sesi aman (`HttpOnly`, masa berlaku 12 jam) dibuat dan Anda langsung masuk ke halaman **Kalender Kegiatan**.
   - **Ditolak:** muncul tampilan **Akses belum tersedia** beserta tombol **Gunakan Akun Lain**.

### B. Navigasi & Pemantauan Kalender
- **Tampilan Kalender:** pilih tampilan **Bulan**, **Minggu**, atau **Hari**, serta gunakan tombol panah bulan atau **Hari Ini**.
- **Menu Sidebar:**
  - **Kalender Kegiatan:** menampilkan agenda seluruh bagian di Departemen Riset.
  - **Agenda Saya:** memfilter hanya agenda yang menjadi tanggung jawab (PIC) akun yang sedang login, disertai penghitung agenda aktif.
  - **Riwayat Kegiatan:** menampilkan daftar agenda yang berstatus **Selesai**.
  - **Daftar Bagian:** melihat ringkasan bagian (`Administrator`, `Agrotech 1`, `Agrotech 2`, `Resource`), jumlah pegawai aktif, dan filter cepat ke kalender.
- **Pencarian & Filter:** cari agenda berdasarkan judul, ID agenda, nama bagian, atau lokasi, serta filter berdasarkan **Bagian** dan **Status** (`Belum Dimulai`, `Dalam Proses`, `Selesai`).

### C. Aturan Hak Akses & Pembaruan Status Agenda
- **Seluruh pegawai yang login** dapat melihat detail seluruh agenda lintas bagian serta membuka/menyalin **Bukti Penyelesaian (Link Dokumentasi)**.
- **Hanya PIC pemilik agenda** (berdasarkan akun yang sedang login) yang dapat mengubah status agenda (`Belum Dimulai` → `Dalam Proses` → `Selesai`) dan mengisi/mengubah tautan dokumentasi.
- Validasi kepemilikan PIC diberlakukan baik di antarmuka maupun di API server (`PATCH /api/agendas/[id]/status`) menggunakan identitas dari cookie sesi server.

### D. Tambah Agenda & Sinkronisasi Data
- Klik tombol **Tambah Agenda** di sidebar kiri atas untuk membuka Google Form pengajuan agenda baru.
- Setelah mengirim form atau memperbarui data di Google Spreadsheet, klik ikon **Sinkronkan (↻)** di header kanan atas untuk menarik data terbaru.

### E. Keluar dari Akun (Logout)
- Klik ikon **Keluar** di pojok kiri bawah sidebar atau klik kartu profil akun Anda di pojok kanan atas header.
- Pada dialog **Keluar dari akun?**, klik **Keluar** untuk menghapus sesi login dan kembali ke halaman `/login`.
- Jika masa berlaku sesi habis (12 jam), sistem menampilkan dialog **Sesi Anda telah berakhir** agar Anda dapat masuk kembali.
