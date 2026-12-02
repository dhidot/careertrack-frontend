# Favicon CT

**Tanggal:** 2 Desember 2026
**Branch:** `feat/ct-favicon` (dari `main` @ `5bff7ea`)

Favicon bawaan diganti huruf **CT** gelap (`#131712`) di kotak lime (`#c5f277`), sama dengan logo di navbar (warna tema gelap).

| File (`apps/web/src/app/`) | Dipakai untuk |
|---|---|
| `icon.svg` | Tab di browser modern, tajam di semua ukuran |
| `favicon.ico` | Fallback 16/32/48 px |
| `apple-icon.png` | 180 px, home screen iOS (sudut penuh karena iOS membulatkan sendiri) |

## Teknis

- Next.js App Router mengenali nama file ini dan menambahkan `<link rel="icon">` / `apple-touch-icon` sendiri, jadi `layout.tsx` tidak berubah.
- Huruf digambar sebagai path, bukan `<text>`, supaya tidak bergantung pada font perangkat.
- Tebal garis 4 unit di viewBox 32 = 2 px di ukuran 16 px, sejajar grid piksel agar tetap terbaca.
- PNG/ICO dirender dari `icon.svg`.
