# Halaman template tahapan

**Tanggal:** 3 Desember 2026
**Branch:** `feat/step-templates`
**Status:** 347 test website, lint, cek tipe, dan build lulus. Belum dicoba di browser dengan server asli.

## Apa yang dibuat

- Menu dan halaman **Templates** (`/templates`): lihat, tambah, ubah, dan hapus template.
- Pilihan template di form lamaran baru.
- Tombol **Use template** dan **Save as template** di kartu Steps.

## Cara kerja

1. Browser memanggil `/api/v1/career/step-templates` di Next.js.
2. Next.js hanya meneruskan path dan metode yang diizinkan.
3. Career Service mengecek pemiliknya, lalu menyimpan atau menyalin tahap.

## Keputusan

- **Satu tahap per baris.** Urutan diubah dengan memindahkan baris, dan daftar bisa langsung ditempel.
- **Ada pratinjau sebelum dipakai**, supaya user tahu tahap apa yang akan ditambahkan.
- **Form lamaran tetap bisa dipakai** kalau daftar template gagal dimuat.
- **Teks tetap ada** saat gagal menyimpan. Kalau template sudah diubah di tempat lain, user diminta menyalin teksnya dulu.
- **Hapus butuh konfirmasi**, karena permanen.

## Batasan

Teks yang belum disimpan hilang kalau halaman ditutup atau dimuat ulang.

## Test baru

11 test: 5 halaman template, 4 tombol di kartu Steps, 1 form lamaran, 1 path Next.js.

## Deploy

Backend (career-service #8) harus live lebih dulu.
