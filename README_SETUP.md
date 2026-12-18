# RISET — Sistem Monitoring Agenda (Next.js + Google Sheets API)

Aplikasi monitoring agenda kegiatan berbasis bagian untuk Departemen Riset PT Pupuk Kujang, dibangun dengan **Next.js App Router + TypeScript + Tailwind CSS** dan terhubung langsung ke **Google Spreadsheet** via Google Sheets API v4 (`googleapis`).

- **Google Spreadsheet Anda:** https://docs.google.com/spreadsheets/d/1VY_PFAfWaLgiN8sGzB0797jg0hHXYHJFu4vslwMQL3Q/edit

---

## 1. Jalankan di Lokal (Langsung Jalan!)

```powershell
npm install
npm run dev
```

Buka http://localhost:3000 di browser.
- Jika kredensial Service Account belum diisi, aplikasi otomatis berjalan dengan **Mode Mock Lokal** sehingga tampilan dan semua fitur langsung bisa diuji.

---

## 2. Menghubungkan ke Google Spreadsheet Live (Service Account)

1. Buka [Google Cloud Console](https://console.cloud.google.com/) → buat project baru (misal `riset-agenda`) atau pilih project yang ada.
2. Aktifkan API: **APIs & Services → Library** → cari **`Google Sheets API`** → klik **Enable**.
3. Buat Service Account:
   - Masuk ke **IAM & Admin → Service Accounts** → klik **Create Service Account**.
   - Beri nama misal `riset-sheets-bot` → klik **Create and Continue** → **Done**.
   - Klik email Service Account yang baru dibuat (`riset-sheets-bot@...iam.gserviceaccount.com`) → buka tab **Keys** → **Add Key → Create new key → JSON** → file `.json` otomatis terunduh.
4. **WAJIB — Bagikan Spreadsheet ke Service Account:**
   - Buka https://docs.google.com/spreadsheets/d/1VY_PFAfWaLgiN8sGzB0797jg0hHXYHJFu4vslwMQL3Q/edit
   - Klik **Share** → masukkan `client_email` dari file JSON tadi → pilih akses **Editor** → klik **Send**.
5. Isi `.env.local` (untuk lokal) dengan nilai dari file JSON tersebut:
   ```env
   GOOGLE_SPREADSHEET_ID=1VY_PFAfWaLgiN8sGzB0797jg0hHXYHJFu4vslwMQL3Q
   GOOGLE_SERVICE_ACCOUNT_EMAIL=riset-sheets-bot@nama-project.iam.gserviceaccount.com
   GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nISI_PRIVATE_KEY_ANDA\n-----END PRIVATE KEY-----\n"
   NEXT_PUBLIC_GOOGLE_FORM_URL=https://docs.google.com/forms/d/e/LINK_FORM_ANDA/viewform
   ```
6. Restart `npm run dev` → status di sidebar kiri bawah otomatis berubah hijau menjadi **`Google Sheets Aktif`**, dan agenda **`AG-2026-014`** dari Google Form langsung tampil!

---

## 3. Deploy ke Vercel (1 Klik)

1. Push folder proyek ini ke repository GitHub Anda *(file `.env.local` otomatis diabaikan oleh `.gitignore` sehingga private key tetap aman)*.
2. Buka https://vercel.com/new → **Import** repository tersebut *(Framework Preset otomatis terdeteksi: **Next.js**)*.
3. Di bagian **Environment Variables**, masukkan 4 variabel yang sama:
   - `GOOGLE_SPREADSHEET_ID`
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `GOOGLE_PRIVATE_KEY` *(paste persis termasuk `-----BEGIN PRIVATE KEY-----` sampai `-----END PRIVATE KEY-----`)*
   - `NEXT_PUBLIC_GOOGLE_FORM_URL`
   - `AUTH_SESSION_SECRET` *(string acak untuk penandatanganan cookie sesi login pegawai)*
4. Klik **Deploy** → selesai!
