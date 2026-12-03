# Papan kanban menempel ke kiri

**Tanggal:** 3 Desember 2026
**Branch:** `feat/calendar` (satu PR dengan kalender)
**Status:** 359 test website, lint, cek tipe, dan build lulus.

## Masalah

Kolom pertama menempel di tepi kiri (jarak 0 px), padahal judulnya punya jarak.

## Penyebab

Papan memakai scroll snap. Snap mengabaikan `padding`, jadi kolom pertama ditarik sampai ke tepi kiri.

## Perbaikan

- Jarak yang sama ditambahkan sebagai `scroll-padding`.
- Awal kolom dibuat sejajar dengan judul, juga di layar lebar.
- Lebar judul disamakan dengan halaman List (76rem).

## Hasil ukur di Chrome

Memakai halaman contoh dengan CSS hasil build.

| Lebar layar | Kolom pertama, sebelum | Kolom pertama, sesudah | Judul, sesudah |
|---|---|---|---|
| 600 | 0 | 20 | 20 |
| 1024 | 0 | 32 | 32 |
| 1440 | 0 | 112 | 112 |
| 1920 | 0 | 352 | 352 |
