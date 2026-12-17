# Dashboard AHI UPT Bogor

Dashboard Asset Health Index (AHI) peralatan gardu induk UPT Bogor. Situs statis (HTML + JS, tanpa build), siap di-deploy ke Vercel.

## Isi
- `public/index.html`, `public/style.css`, `public/app.js` — tampilan dashboard
- `public/data.js` — data aset (dibuat dari file Excel Evaluasi AHI)
- `scripts/build_data.py` — skrip pembaruan data bulanan
- `vercel.json` — konfigurasi Vercel (folder yang di-deploy: `public`)

## Deploy ke Vercel
**Cara A — lewat GitHub (disarankan, otomatis update):**
1. Unggah folder ini ke repository GitHub (boleh private).
2. Di https://vercel.com/new pilih *Import Git Repository*, pilih repo tersebut.
3. Framework Preset: **Other**. Klik **Deploy**. Selesai.
Setiap kali `public/data.js` diperbarui dan di-push, Vercel otomatis deploy ulang.

**Cara B — lewat Vercel CLI dari komputer:**
```
npm i -g vercel
vercel          # pertama kali: login & buat project
vercel --prod   # deploy ke URL produksi
```

## Pembaruan data bulanan
1. Siapkan file Excel Evaluasi AHI terbaru (sheet `DASHBOARD ALL` dan `DASHBOARD UPT`).
2. Jalankan (perlu Python 3 dan `pip install openpyxl`):
   ```
   python scripts/build_data.py "DRAFT_EVALUASI AHI.xlsx" --bulan "Desember 2026"
   ```
3. Commit & push `public/data.js` (Cara A) atau jalankan `vercel --prod` (Cara B).

Catatan: kolom AHI yang dipakai adalah kolom ke-13 sheet `DASHBOARD ALL` (bulan terbaru). Persentase AHI = aset bukan Critical ÷ jumlah aset.

## Coba di komputer
Buka `public/index.html` langsung di browser, atau jalankan `python -m http.server` di folder `public`.
