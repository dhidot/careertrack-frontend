# Landing page diperbarui + auto-redirect ke dashboard

**Tanggal:** 1 Desember 2026
**Branch:** `feat/landing-refresh` (dari `main` @ `a847556`)
**Bergantung pada:** tidak ada perubahan backend.

---

## Jadi, sebenarnya ini ngapain?

1. **Tidak ada lagi penomoran "/ 001", "/ 002", "/ 003"** di landing page, dan juga di panel kiri halaman login/register ("YOUR NEXT CHAPTER / 001").
2. **Isi landing disesuaikan dengan fitur yang benar-benar sudah ada**, bukan teks generik:

| Bagian | Sebelum | Sesudah |
|---|---|---|
| Label section | WHY CAREERTRACK / 001, THE PROCESS / 002, YOUR NEXT MOVE / 003 | WHY CAREERTRACK, HOW IT WORKS, YOUR NEXT MOVE |
| Kartu fitur | Everything in one place / See where you stand / Make your next move (+ "/ 01") | **Steps that match the company** · **Know where you are now** · **Drag to update** |
| Langkah | 01 / Capture, 02 / Organize, 03 / Move forward | **Add it** · **Track the steps** · **Move it forward** (urutan lewat `<ol>`, titik lime menggantikan angka) |
| Deskripsi hero | "Less time juggling spreadsheets…" | "Give every application its own steps, see where you are now, and move it along a board as things change. No more spreadsheets." |

3. **User yang sudah login dan mengetik domain polos langsung masuk dashboard.**

```
GET /                     (tanpa cookie session)   → 200 landing page
GET /  + careertrack_access                         → 307 /dashboard
GET /  + careertrack_refresh (access sudah expired) → 307 /dashboard → guard → /session/recover → /dashboard
GET /login + cookie apa pun                         → 200 (proxy hanya berjalan di "/")
```

---

## Cara kerjanya (teknis)

### Kenapa `proxy.ts`, bukan cek di `page.tsx`

Percobaan pertama: `page.tsx` dijadikan async lalu memanggil `cookies()` + `getServerSession()`. Test lulus, tapi **`next build` gagal**:

```
Error: Route "/": Next.js encountered uncached or runtime data during prerendering.
```

Proyek ini memakai `cacheComponents: true`, jadi `/` di-prerender statis. Membaca cookie di halaman itu butuh `<Suspense>`. Akibatnya, landing statis terkirim dulu lalu redirect menyusul, dan user yang sudah login melihat landing **berkedip** sebelum pindah ke dashboard.

`src/proxy.ts` (nama baru *middleware* di Next 16) berjalan **sebelum** routing, jadi:
- tidak ada kedipan, karena redirect terjadi sebelum HTML dikirim,
- `/` tetap `○ (Static)` di output build,
- `matcher: "/"` membatasi proxy hanya ke domain polos; halaman lain tidak terkena biaya apa pun.

### Hanya mengecek *keberadaan* cookie

Proxy tidak memverifikasi token ke gateway, cukup `request.cookies.has(...)` untuk `careertrack_access` atau `careertrack_refresh`. Alasannya:
- cookie access punya `maxAge` yang sama dengan umur token-nya, jadi kalau cookie-nya ada, hampir pasti token-nya masih valid;
- verifikasi yang sebenarnya sudah dilakukan `ServerSessionGuard` di `/dashboard`: token valid berarti dashboard tampil, token expired berarti `/session/recover` (rotasi refresh token), dan kalau gagal ke `/login`;
- landing tidak menambah satu pun request ke backend.

### Batasan yang diketahui

Refresh cookie yang **sudah dicabut** di server tapi masih tersimpan di browser (misalnya setelah "logout dari semua perangkat" di device lain) tidak dihapus oleh `/api/v1/auth/refresh`. Ini disengaja, untuk menghindari race dengan tab lain yang baru me-refresh. Pengunjung seperti itu akan diarahkan `/` → `/dashboard` → `/login`, bukan ke landing. Begitu login ulang, cookie diganti dan semuanya normal. Kasusnya jarang, jadi tidak ditangani khusus.

---

## File yang berubah

| File | Perubahan |
|---|---|
| `apps/web/src/proxy.ts` | **Baru.** Redirect `/` → `/dashboard` kalau ada cookie session |
| `apps/web/src/proxy.test.ts` | **Baru.** 6 test: matcher, tanpa cookie, access/refresh/keduanya, cookie lain diabaikan |
| `apps/web/src/app/page.tsx` | Teks fitur/langkah/hero baru, penomoran dihapus, langkah jadi `<ol>` |
| `apps/web/src/app/page.test.tsx` | Nama kartu fitur baru + test "tidak ada label bernomor" |
| `apps/web/src/app/(auth)/layout.tsx` | "YOUR NEXT CHAPTER / 001" → "YOUR NEXT CHAPTER" |

## Verifikasi

- `vitest run`: 44 file, 318 test lulus.
- `eslint` dan `tsc --noEmit`: bersih.
- `next build`: lulus, `/` tetap static, `ƒ Proxy (Middleware)` terdaftar.
- `next start` + `curl`: tanpa cookie 200; dengan `careertrack_access` atau `careertrack_refresh` 307 → `/dashboard`; `/login` dengan cookie tetap 200. HTML landing tidak mengandung pola `/ 0x`.
