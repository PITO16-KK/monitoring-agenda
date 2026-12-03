# Panduan Hosting & Setup Backend Google Spreadsheet — RISET Activity Calendar

link web : https://script.google.com/macros/s/AKfycbyrjSC_vA7Q1WHQRwGqSPb4h22CEcfUOUcqxmuQlRD4PWogD30jjXkaCQiitqTmfX0r/exec

Aplikasi ini dirancang agar **frontend (`index.html`) dan backend (`Code.gs`) di-host langsung bersama di dalam Google Apps Script** — cukup **1 link Web App**, gratis selamanya, tanpa server tambahan, dan otomatis terhubung ke Google Spreadsheet Anda!

- **Google Spreadsheet Anda:** https://docs.google.com/spreadsheets/d/1VY_PFAfWaLgiN8sGzB0797jg0hHXYHJFu4vslwMQL3Q/edit
- **Tab Database (sudah dibuat otomatis):** `SECTIONS`, `EMPLOYEES`, `AGENDAS`, `STATUS_HISTORY`

---

## Cara Deploy 1-Link Hosting di Google Apps Script (4 Langkah)

### Langkah 1 — Buka Apps Script dari Spreadsheet
1. Buka Spreadsheet Anda: https://docs.google.com/spreadsheets/d/1VY_PFAfWaLgiN8sGzB0797jg0hHXYHJFu4vslwMQL3Q/edit
2. Di menu atas, klik **Extensions → Apps Script** (*Ekstensi → Apps Script*).

### Langkah 2 — Masukkan File `Code.gs` (Backend)
1. Klik file **`Code.gs`** di panel kiri editor Apps Script.
2. Hapus seluruh isi default-nya, lalu **salin & tempel seluruh isi [`backend/Code.gs`](Code.gs)**.

### Langkah 3 — Tambahkan File `index.html` (Frontend)
1. Di panel kiri bagian **Files**, klik ikon **`+`** → pilih **HTML**.
2. Beri nama persis **`index`** *(Apps Script akan otomatis menyimpannya sebagai `index.html`)*.
3. Hapus seluruh isi default-nya, lalu **salin & tempel seluruh isi [`backend/index.html`](index.html)**.
4. Tekan **`Ctrl + S`** untuk menyimpan semua file.

### Langkah 4 — Deploy sebagai Web App (Dapat Link Online!)
1. Klik tombol biru **Deploy** di kanan atas → pilih **New deployment** (*Deployment baru*).
2. Klik ikon gir di samping *Select type* → pilih **Web app** (*Aplikasi web*).
3. Atur konfigurasi:
   - **Description**: `RISET Kalender Kegiatan v1`
   - **Execute as**: **Me** (*Saya*)
   - **Who has access**: **Anyone** *(atau Anyone within PT Pupuk Kujang bila seluruh pegawai memakai akun Workspace kantor)*
4. Klik **Deploy**.
   - Jika muncul *Authorize access*, klik **Review Permissions → pilih akun Google Anda → Advanced → Go to ... (unsafe) → Allow**.
5. Salin **Web app URL** (`https://script.google.com/macros/s/.../exec`) — **itulah link aplikasi online Anda!**
   - Buka link tersebut di browser: kalender langsung tampil dan otomatis tersambung ke Google Spreadsheet (status sidebar langsung menampilkan **`Google Sheets Aktif`** tanpa perlu mengatur URL API lagi!).

> **Jika suatu saat mengubah `Code.gs` atau `index.html`:** klik **Deploy → Manage deployments → ikon pensil (Edit) → Version: New version → Deploy** agar perubahan langsung live di URL yang sama.

---

## Sinkronisasi Otomatis dengan Google Forms (Opsional)

Agar tombol **Tambah Agenda** otomatis menyimpan agenda baru ke tab `AGENDAS`:

1. Buat Google Form dengan pertanyaan berikut:
   - Aktifkan **Settings → Responses → Collect email addresses** (atau buat pertanyaan **`Email PIC`**)
   - **`Nama Kegiatan`** (Short answer)
   - **`Deskripsi Kegiatan`** (Paragraph)
   - **`Tanggal Mulai`** (Date)
   - **`Target Selesai`** (Date)
   - **`Lokasi Kegiatan`** (Short answer)
   - **`Catatan`** (Paragraph, opsional)
2. Di tab **Responses** Google Form, klik **Link to Sheets → Select existing spreadsheet** → pilih **`RISET — Database Monitoring Agenda`**.
3. Di editor Apps Script, pilih fungsi **`installFormSubmitTrigger`** pada dropdown toolbar → klik **Run** sekali.
4. Tempel link Google Form tersebut melalui tombol **Atur** di sidebar aplikasi (atau langsung isi `APP_CONFIG.GOOGLE_FORM_URL` di `index.html` sebelum deploy).

---

## Mengelola Data Langsung dari Google Spreadsheet

- **Tambah Bagian Baru:** Tambah 1 baris di tab `SECTIONS` (`id`, `name`, `color`, `backgroundColor`, `TRUE`). Filter bagian dan warna event di kalender otomatis bertambah setelah tombol **Sinkronkan (↻)** diklik.
- **Tambah Pegawai Baru:** Tambah 1 baris di tab `EMPLOYEES` dengan `sectionId` sesuai `id` di tab `SECTIONS`.
- **Aturan Hak Akses:** Seluruh pegawai dapat melihat semua agenda & membuka link bukti penyelesaian, namun hanya PIC pemilik agenda (`employeeId`) yang diizinkan mengubah status & link dokumentasi (divalidasi di frontend dan backend `Code.gs`).

---

## Struktur API (Juga Tetap Bisa Diakses sebagai JSON API Eksternal)

- `GET` tanpa parameter → Menampilkan aplikasi web (`index.html` via `HtmlService`)
- `GET ?action=health` → Cek status API & nama Spreadsheet
- `GET ?action=bootstrap` → Ambil seluruh `sections`, `employees`, `agendas`
- `POST` (`Content-Type: text/plain;charset=utf-8`) → `updateStatus`, `createAgenda`, `addSection`
- `google.script.run` (otomatis saat dibuka dari link Apps Script) → `apiBootstrap()`, `apiUpdateStatus(payload)`, `apiCreateAgenda(payload)`, `apiAddSection(payload)`
