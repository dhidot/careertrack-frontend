# Halaman Forgot password dan Reset password

**Tanggal:** 8 Desember 2026
**Branch:** `feat/password-reset`

Bagian terakhir dari fitur "Forgot password". Backend-nya ada di auth-service, notification-service, dan gateway (PR terpisah).

## Yang berubah

- **Halaman login:** tulisan "Forgot password?" sekarang link ke `/forgot-password`. Sebelumnya cuma teks biasa.
- **`/forgot-password`:** user mengisi email, lalu muncul "Check your email". Tulisannya sama, baik email terdaftar maupun tidak. Ada keterangan link berlaku 30 menit dan saran untuk cek folder Spam.
- **`/reset-password`:** halaman yang dibuka dari link di email.
  - Kalau link-nya rusak, kedaluwarsa, atau sudah dipakai, muncul "This link can't be used" dengan tombol "Get a new link".
  - Kalau link-nya baik, user mengisi password baru dua kali, lalu dibawa ke halaman login.
- **Halaman login** sekarang punya pemberitahuan baru untuk `?reset=1`: "Your password has been changed. You were signed out on every device."

## Route BFF baru

| Route | Diteruskan ke gateway |
| --- | --- |
| `POST /api/v1/auth/forgot-password` | `/api/auth/forgot-password` |
| `POST /api/v1/auth/reset-password` | `/api/auth/reset-password` |

Keduanya:

- hanya menerima permintaan dari situs sendiri (cek `Origin`);
- mengecek isi request dengan zod sebelum memanggil gateway;
- meneruskan IP browser lewat `gatewayClientHeaders`, supaya batas per IP di gateway berlaku per orang, bukan untuk semua user Vercel sekaligus;
- menjawab dengan `Cache-Control: no-store`;
- tidak pernah mengulang token atau password di jawabannya.

`reset-password` meneruskan pesan 400 dari auth (misalnya "This password is too common..."), tapi hanya kalau berupa teks pendek, maksimal 200 karakter.

## Keamanan token di browser

- Token ada setelah `#` di link. Bagian ini tidak pernah dikirim browser ke server mana pun, termasuk ke Vercel.
- Begitu halaman dibuka, token dibaca lalu langsung dihapus dari address bar (`history.replaceState`). Token tidak tersimpan di riwayat browser.
- Token hanya disimpan di memori (state React), tidak di `localStorage` atau cookie.
- Halaman reset memakai `referrer: no-referrer` dan `noindex`.

## Teknis

- Bagian form yang dipakai bersama (`FieldError`, `getInputClassName`, `getResponseMessage`) dipindah ke `form-fields.tsx`. Form daftar ikut memakainya. Tampilannya tidak berubah.
- Aturan email dan password dipindah ke `emailField` dan `passwordField` di `register-schema.ts`. Jadi form daftar dan form reset selalu memakai aturan yang sama.
- Pesan `FORGOT_PASSWORD_SENT` dan `INVALID_RESET_LINK` disimpan di file skema. Next.js tidak mengizinkan file `route.ts` mengekspor apa pun selain handler.
- Token disimpan di `useState`, bukan `useRef`. Lint React melarang membaca ref saat tampilan sedang digambar.
- Halaman baru otomatis publik, karena `src/proxy.ts` hanya menjaga `/`.

## Verifikasi

- `vitest run`: 433 tes lulus (sebelumnya 412).
- Tes baru:
  - kedua route BFF: origin, validasi, jawaban netral, 429/502/503/504, token tidak bocor;
  - kedua form: alur berhasil, link rusak, password tidak sama, password ditolak auth, link kedaluwarsa di tengah jalan;
  - pemberitahuan `?reset=1`.
- `tsc --noEmit`, `eslint`, dan `next build` bersih. Kedua halaman dan kedua route muncul di hasil build.

## Deploy

Merge paling akhir, setelah notification, auth, dan gateway live. Kalau frontend duluan, form akan tampil, tapi permintaannya ditolak backend.

## Perbaikan: build Vercel gagal karena tes halaman legal

- Build pertama di Vercel gagal. Semua 433 tes lolos, tapi Vitest mencatat 2 "unhandled error": `window is not defined` dari `legal-pages.test.tsx`.
- Penyebabnya: tes itu tidak memanggil `cleanup()`. Halaman masih terpasang saat jsdom ditutup. React masih menjalankan pekerjaan sisa setelah `window` hilang, lalu error.
- Di laptop error ini tidak muncul karena tesnya lebih cepat. Di mesin Vercel yang lebih lambat (2 core), pekerjaan sisa itu terjadi setelah jsdom tutup.
- Perbaikan: `afterEach(cleanup)`, sama seperti 28 file tes jsdom lainnya.
