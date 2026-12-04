# CV builder: halaman editor (frontend)

**Tanggal:** 4 Desember 2026
**Branch:** `feat/cv-builder-editor`
**Status:** 389 test lulus (17 baru). Butuh career-service `feat/cv-draft` sudah live.

## Apa yang dibuat

Halaman `/cv/builder` untuk mengisi CV lewat form. Isinya disimpan otomatis ke `GET/PUT /api/career/cv/draft`.
PDF dan pratinjau belum ada; itu PR berikutnya. Halaman ini sengaja **belum diberi link** dari menu atau dari My CV,
supaya user tidak menemukan halaman yang belum bisa membuat PDF. Untuk mencoba, buka alamatnya langsung.

## Isi halaman

- **Profile:** nama, headline, email, HP, lokasi, dan sampai 4 link. CV baru diisi nama dan email dari akun.
- **Bagian:** CV baru dimulai dengan Summary, Experience, Education, Skills. Setiap bagian bisa diganti judulnya,
  digeser ke atas/bawah, disembunyikan dari PDF, atau dihapus (dengan konfirmasi).
- **Item:** pekerjaan, sekolah, proyek, sertifikat, atau entri bebas. Isinya judul, organisasi, lokasi, tanggal mulai/selesai,
  centang "Ongoing", dan sampai 8 poin. Bagian Skills memakai baris "Group: skills".
- **Tambah bagian:** Projects, Certifications, Other (judul sendiri), atau jenis lain.

## Simpan otomatis

1. Setiap perubahan disimpan di memori halaman, lalu ditunggu 1,5 detik sejak ketikan terakhir.
2. Sebelum dikirim, isi dicek dengan aturan yang sama seperti server (`cv-draft.ts`). Tanggal yang salah tidak dikirim,
   dan halaman menyebut bagian mana yang perlu diperbaiki.
3. Hanya satu simpan berjalan pada satu waktu. Perubahan yang dibuat saat simpan berjalan langsung dikirim setelahnya,
   dengan nomor revisi baru.
4. Server membalas nomor revisi baru. Kalau server membalas 409 (CV diubah di tab atau HP lain), simpan otomatis berhenti
   dan muncul tombol **Reload**.
5. Kalau gagal karena jaringan, muncul tombol **Retry**. Menutup tab saat ada perubahan yang belum tersimpan memunculkan peringatan browser.

Status di pojok kanan atas: *Unsaved changes*, *Saving…*, *All changes saved*, atau pesan error.

## Huruf yang tidak bisa dicetak

PDF nanti memakai font Helvetica bawaan, yang hanya punya huruf Eropa Barat (Windows-1252).
`unsupportedCharacters` mencari huruf lain, misalnya emoji atau huruf Jepang, dan halaman menampilkan peringatan.
CV tetap disimpan; hanya PDF-nya yang nanti salah tampil untuk huruf itu.

## Proxy

`/api/v1/career/cv/draft` ditambahkan ke daftar izin proxy (GET, PUT). Batas body umum tetap 16 KB.
Route ini saja yang boleh sampai 128 KB, lewat opsi baru `maxBody`.

## Keputusan

- **Tombol ↑/↓, bukan drag.** Lebih mudah dipakai di HP dan dengan keyboard, dan tidak butuh kode tambahan.
- **Tanggal diketik (2024 atau 2024-03), bukan `type="month"`.** Input bulan tidak bisa menyatakan "tahun saja",
  dan tampilannya berbeda-beda di tiap browser.
- **Semua batas dipasang di input (`maxLength`).** Jadi yang tersisa untuk dicek sebelum simpan hanya tanggal dan ukuran total.

## Test

- `cv-draft.test.ts` (7): CV baru, ID, tanggal, ukuran total, huruf Helvetica, geser urutan.
- `cv-builder.test.tsx` (9): simpan setelah berhenti mengetik, nomor revisi, perubahan saat simpan berjalan, konflik + Reload,
  tanggal salah tidak dikirim, Retry, geser/sembunyikan/tambah/hapus bagian, poin dan Ongoing, sesi habis.
- `route.test.ts` (+1): body besar hanya boleh di `cv/draft`, tetap ditolak di route lain, DELETE dan origin luar ditolak.
