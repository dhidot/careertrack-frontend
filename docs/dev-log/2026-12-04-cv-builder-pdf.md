# CV builder: PDF dan pratinjau (frontend)

**Tanggal:** 4 Desember 2026
**Branch:** `feat/cv-builder-pdf`
**Status:** 406 test lulus (17 baru). Typecheck, lint, dan `next build` bersih.

## Apa yang dibuat

- **Pratinjau langsung** di halaman `/cv/builder`. Di laptop, form di kiri dan pratinjau di kanan.
  Di HP, ada tab **Edit** dan **Preview**.
- **Download PDF:** PDF dibuat di browser dan langsung diunduh, dengan nama seperti `Rina Kartika CV.pdf`.
- **Save as My CV:** PDF yang sama diunggah ke My CV, setelah konfirmasi. Ikut batas 5 unggah per hari.
- **Link ke builder** dari halaman My CV, dan link kembali dari builder.

## Cara kerja

1. `layoutCv(draft)` mengubah draf jadi "rencana tata letak":
   - bagian yang disembunyikan atau kosong dibuang;
   - tanggal ditulis seperti `Mar 2024 – Present`;
   - `**tebal**` dan `_miring_` diubah jadi potongan teks dengan gaya.
2. **Pratinjau HTML** (`ClassicPreview`) dan **PDF** (`ClassicDocument`) sama-sama menggambar dari rencana itu,
   dengan ukuran dari satu file (`classic-style.ts`). Jadi isinya selalu sama.
3. PDF dibuat dengan `@react-pdf/renderer` 4.9.2. Kodenya baru dimuat saat tombol ditekan (`import()`),
   jadi halaman lain dan pembukaan pertama builder tidak bertambah berat.

## Keputusan

- **Pratinjau HTML, bukan PDF di dalam halaman.** Chrome di Android tidak bisa menampilkan PDF di dalam halaman.
  Membuat ulang PDF di setiap ketikan juga berat. Kekurangannya: batas halaman hanya terlihat di PDF.
- **Font Helvetica bawaan PDF.** Tidak ada file font yang diunduh atau ditanam, jadi PDF sangat kecil
  (contoh 1 halaman sekitar 4 KB). Test memastikan tidak ada font tertanam.
- **Kata tidak dipotong dengan tanda hubung** (`registerHyphenationCallback`).
- **Baris kontak dipecah per item.** Sebelumnya baris panjang bisa terpotong di tengah link.
- **Item pendek tidak terbelah ke dua halaman.** Item dengan lebih dari 4 poin boleh lanjut ke halaman berikutnya.
  Judul bagian tidak dibiarkan sendirian di bawah halaman (`minPresenceAhead`).
- **Garis bawah `_` hanya dianggap miring kalau diapit spasi atau tanda baca.** Jadi `snake_case` dan email tidak berubah.

## Test

- `cv-layout.test.ts` (9): tebal/miring, garis bawah di nama dan email, tanggal, bagian kosong/tersembunyi, urutan, nama file, link.
- `classic-pdf.test.tsx` (2): PDF asli (`%PDF-` … `%%EOF`), font bawaan tanpa font tertanam, CV panjang jadi beberapa halaman, CV kosong tetap jadi PDF.
- `cv-builder.test.tsx` (+5): pratinjau ikut berubah, Download PDF dengan nama file, Save as My CV setelah konfirmasi, pesan batas unggah, pesan kalau PDF gagal dibuat.
- `cv-page.test.tsx` (+1): link ke builder.
