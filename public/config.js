/* =========================================================
   PENGATURAN SUMBER DATA — DASHBOARD ASDIG UPT BOGOR
   ---------------------------------------------------------
   Sumber: Google Sheets "DASHBOARD ASDIG".
   Cara A (disarankan): File → Bagikan → Publikasikan ke web →
     "Seluruh dokumen" + format "Nilai yang dipisahkan koma (.csv)" → Publikasikan.
     Salin link-nya, ambil bagian setelah /d/e/ sampai sebelum /pub
     (diawali 2PACX-...), lalu tempel di pubId di bawah.
   Cara B: kosongkan pubId, lalu bagikan sheet "Siapa saja yang memiliki link
     → Pelihat". Dashboard membaca lewat spreadsheetId (kurang andal untuk
     kolom campuran angka/teks, jadi Cara A lebih disarankan).
   Jika keduanya gagal, dashboard memakai data cadangan (data.js, prog-data.js).
   ========================================================= */
window.AHI_CONFIG = {
  spreadsheetId: "1ceD2ghGCfJQ0PhOkeMcKZJZHFnxhy8Ud4M_UUjNjv5U",
  pubId: "2PACX-1vR3JAO6IZhoWYczWzXLKsgEuGKI5H3dDrwME_7tA1qeAQ3oMhEZ1dFVlgaeTQMqY_Mr9Nm8J5yW-isr",

  // gid tiap sheet (angka setelah gid= di URL sheet)
  sheets: {
    aset: { gid: "1434775009", nama: "1. AHI MTU" },
    program: [
      { key: "pk", gid: "898652488", nama: "2. PROGRAM KERJA", judul: "Program Kerja Trafo" },
      { key: "pd", gid: "270768592", nama: "3. PENGUJIAN PD 2027", judul: "Pengujian PD 2027" },
      { key: "dga", gid: "1745435735", nama: "4. PENGUJIAN DGA DAN KARAKTERISTIK 2027", judul: "DGA & Karakteristik 2027" }
    ]
  },

  // Nama UPT (kolom NAMAUPT)
  upt: "UPT BOGOR",

  // AHI utama saat dashboard dibuka: "evaluasi" (AHI SETELAH EVALUASI) atau "sistem" (kolom AHI)
  ahiUtama: "evaluasi",

  // Seberapa sering dashboard mengecek perubahan di Google Sheets (menit).
  // Catatan: Google memperbarui CSV hasil "Publikasikan ke web" kira-kira tiap 5 menit.
  refreshMenit: 2
};
