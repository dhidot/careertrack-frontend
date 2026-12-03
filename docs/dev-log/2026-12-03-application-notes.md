# Tampilan catatan per lamaran

**Tanggal:** 3 Desember 2026
**Branch:** `feat/application-notes`
**Status:** 336 test website, lint, cek tipe, dan build lulus. Belum dicoba di browser dengan server asli.

## Apa yang dibuat

Halaman detail lamaran punya kartu **Notes**, di antara Steps dan History. User bisa menambah, melihat, mengubah, dan menghapus catatan.

## Cara kerja

1. Browser memanggil `/api/v1/career/applications/{id}/notes` di Next.js.
2. Next.js mengecek path, lalu meneruskan ke gateway dengan token dari cookie.
3. Career Service mengecek pemiliknya dan menyimpan catatan.

## Keputusan

- **Catatan tampil sebagai teks biasa.** Kode HTML di dalam catatan tidak dijalankan.
- **Hanya path catatan yang dipakai yang diizinkan.** Path lain ditolak Next.js.
- **Refresh otomatis berhenti saat form catatan terbuka.** Halaman detail juga ikut berhenti, supaya teks tidak hilang saat user pindah tab.
- **Teks tetap ada saat gagal menyimpan.**
- **Catatan yang sudah diubah di tempat lain:** user diminta menyalin teksnya dulu, lalu memuat ulang.
- **Hapus butuh konfirmasi**, karena permanen.

## Batasan

Teks yang belum disimpan tidak disimpan sementara. Menutup atau memuat ulang halaman akan menghapusnya.

## Test baru

11 test: 9 untuk kartu catatan, 1 untuk path Next.js, 1 untuk catatan yang sudah tidak ada.

## Deploy

Backend (career-service #7) harus live lebih dulu.
