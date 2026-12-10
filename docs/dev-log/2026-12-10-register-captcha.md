# Kotak CAPTCHA di form daftar

**Tanggal:** 10 Desember 2026
**Branch:** `feat/register-captcha`

Bagian frontend dari CAPTCHA pendaftaran. Pengecekan tokennya ada di auth-service (PR `feat/register-captcha`).

## Yang berubah

- **Form daftar** menampilkan kotak Cloudflare Turnstile di atas tombol "Create account". Kebanyakan orang langsung lolos. Sebagian kecil diminta klik sekali.
- **Tombol "Create account"** tidak mengirim apa pun sebelum kotak itu selesai. Kalau ditekan terlalu cepat, muncul "Please wait a moment while we check that you are human."
- **Kalau kotak gagal dimuat** (misalnya karena ad blocker), muncul petunjuk untuk mematikan blocker atau memuat ulang halaman.
- **Setelah pendaftaran gagal** (misalnya email sudah terdaftar), kotak membuat token baru, karena token hanya bisa dipakai sekali.
- **Privacy Policy bagian 4** sekarang mencantumkan Cloudflare Turnstile: apa yang dicek (sinyal teknis browser dan IP), dan bahwa Turnstile tidak memakai cookie iklan.

## Teknis

- `turnstile-widget.tsx` memuat script Cloudflare sekali saja, lalu menggambar kotaknya dengan `action: "register"` dan tema yang mengikuti tema situs.
- Kunci publik dibaca dari `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. Kalau kosong, kotak tidak ditampilkan dan form berjalan seperti sebelumnya. Ini dipakai untuk laptop dan tes.
- Route BFF register menerima `captchaToken` (maksimal 2048 karakter) dan meneruskannya ke auth. Kalau auth menjawab 503 (pengecekan CAPTCHA sedang tidak bisa dilakukan), pesan auth diteruskan ke user.

## Verifikasi

- `vitest run`: 462 tes lulus (sebelumnya 454).
- Tes baru:
  - **form dengan Turnstile:** kotak tampil untuk aksi `register`; form menunggu token; token ikut terkirim; token baru dibuat setelah gagal; pesan muncul kalau kotak gagal dimuat;
  - **route BFF:** token diteruskan; token terlalu panjang ditolak; pesan 503 dari auth diteruskan.
- `tsc --noEmit`, `eslint`, dan `next build` bersih.
- Dicek di laptop dengan kunci tes Cloudflare: kotak tampil dan lolos, di tema gelap dan terang.

## Deploy

Urutannya ada di dev-log auth. Ringkasnya: auth dulu, lalu isi kunci publik di Vercel dan deploy frontend, baru terakhir pasang kunci rahasia di server.
