# Halaman Lamaran: daftar, tambah, detail, status, arsip, riwayat (P5)

**Tanggal:** 30 November 2026
**Branch:** `feat/applications-pages`
**Bergantung pada:** career-service PR #1 (sudah di-merge). Di production, halaman ini baru berfungsi setelah **career-service di-deploy** dan Caddy meneruskan `/api/career/*`.

---

## Jadi, sebenarnya ini ngapain?

Menu **Applications** di sidebar sekarang aktif. User bisa:

| Halaman | Isi |
|---|---|
| `/applications` | Daftar lamaran (terbaru di atas), tab **Aktif/Arsip**, **cari** perusahaan/posisi, **filter status**, halaman 20 per halaman, tombol **Add application** |
| `/applications/[id]` | Detail lamaran, **ganti status** langsung dari dropdown, **Edit**, **Archive/Restore**, link lowongan, dan **riwayat** ("Added as Applied", "Status: Applied → Offer", ...) |

Kalau lamaran yang sama diubah di tab atau HP lain, halaman tidak diam-diam menimpa. Halaman menampilkan "diubah di tempat lain" dan tombol **Reload latest**.

---

## Alur data

```
Browser ──fetch /api/v1/career/...──▶ Next.js BFF ──Bearer token──▶ Gateway ──▶ career-service
          (cookie HttpOnly, tanpa token)  (allowlist path)           (cek token + pencabutan)
```

Browser **tidak pernah memegang access token**. BFF membaca cookie HttpOnly dan meneruskannya sebagai `Authorization: Bearer`.

---

## Yang berubah

| File | Isi |
|---|---|
| `app/api/v1/career/[...path]/route.ts` | Proxy BFF ke `/api/career/**` |
| `features/applications/lib/career-client.ts` | Fungsi API di browser + refresh-lalu-ulang saat 401 |
| `features/applications/types.ts` | Tipe + skema zod respons (status, work mode, detail, halaman, riwayat) |
| `features/applications/schemas/application-form-schema.ts` | Validasi form, sama dengan aturan backend |
| `features/applications/components/*` | `ApplicationsList`, `ApplicationDetail`, `ApplicationForm`, `StatusBadge` |
| `app/(app)/applications/page.tsx`, `[id]/page.tsx` | Route halaman |
| `app-sidebar.tsx` | Menu Applications diaktifkan |

---

## Keputusan teknis dan alasannya

### 1. BFF memakai allowlist, bukan meneruskan semua path
Hanya 5 pola path yang diteruskan, masing-masing dengan method-nya (misalnya `applications/{uuid}/status` hanya `PATCH`). Id harus berbentuk UUID, sehingga `../`, path admin, atau method lain langsung dibalas 404/405 **tanpa** menyentuh gateway. Query parameter juga di-allowlist (`archived,status,q,page,size`). Dengan begitu, endpoint baru di backend tidak otomatis terbuka ke internet sebelum sengaja ditambahkan.

### 2. BFF **tidak** me-refresh token sendiri
Refresh token **berotasi**: sekali dipakai, langsung diganti. Halaman detail memanggil dua endpoint sekaligus (detail + riwayat). Kalau keduanya mendapat 401 lalu masing-masing mencoba refresh di server, request kedua memakai refresh token yang sudah diganti dan gagal, sehingga user bisa ter-logout tanpa alasan.

Solusinya: BFF membalas 401, lalu client memanggil `getSession()` yang **single-flight** (beberapa pemanggil berbagi satu proses refresh), kemudian mengulang request **satu kali**. Kalau masih 401, berhenti dan arahkan ke login. Tidak ada loop.

### 3. Pengaman lain di BFF
- Perubahan (POST/PUT/PATCH) hanya diterima dari origin sendiri, sebagai pertahanan CSRF tambahan di atas cookie `SameSite=Lax`.
- Body harus JSON valid dan maksimal 16 KB.
- Error 5xx dari backend diubah jadi pesan umum, supaya detail internal (stack trace) tidak sampai ke browser. 400/404/409 diteruskan apa adanya karena pesannya memang aman untuk user.
- Timeout → 504, gagal konek → 503.

### 4. Link lowongan dicek dua kali
Backend sudah menolak selain http(s). Halaman detail tetap mengecek ulang protokol sebelum merender `<a>`, dan memakai `rel="noopener noreferrer nofollow"`. Kalau suatu saat ada data lama yang lolos, `javascript:` tetap tidak bisa dieksekusi.

### 5. `version` selalu dikirim
Setiap perubahan mengirim `version` yang sedang ditampilkan. 409 menampilkan pesan dari server dan tombol **Reload latest**, tidak menimpa diam-diam.

### 6. Pola effect yang lolos lint React 19
Lint `react-hooks/set-state-in-effect` menolak memanggil fungsi yang melakukan setState langsung dari effect. Polanya mengikuti `auth-provider`: fetch di dalam effect, setState di callback `.then`, flag `active` untuk membuang respons dari filter lama (misalnya saat user mengetik cepat di kotak cari), dan counter `reloadKey` untuk memicu muat ulang.

---

## Verifikasi

- `tsc`, `eslint`, dan `next build` bersih.
- **Test: 252/252** (sebelumnya 229, +23):
  - **BFF (7):** token diteruskan sebagai Bearer, query di luar allowlist dibuang, path/method/id bukan UUID/traversal ditolak tanpa memanggil upstream, tanpa cookie → 401, beda origin atau tanpa origin → 403, JSON rusak → 400, body > 16 KB → 413, 409 diteruskan apa adanya, 500 → 502 tanpa bocor detail, timeout → 504, gagal konek → 503.
  - **Client (7):** 401 → refresh → ulang satu kali, refresh gagal → unauthenticated tanpa ulang, 401 kedua tidak loop, 409 → conflict, 400 → field errors, respons rusak, jaringan putus.
  - **Komponen (9):** daftar berupa link ke detail, empty state, validasi form sebelum kirim (wajib, `javascript:`), payload create dinormalisasi, redirect login, detail + riwayat, link non-http tidak dirender, ganti status mengirim versi saat ini, conflict → Reload latest memuat versi terbaru, not found.
  - Test sidebar diperbarui: Applications sekarang link; Interviews masih nonaktif.

### Cek balik (mutasi)
| Mutasi | Test yang gagal |
|---|---|
| Cek origin dihapus | `rejects cross-origin and origin-less changes` |
| Allowlist query dihapus | `forwards the cookie ... only allowlisted query params` |
| Link dirender tanpa cek protokol | `never renders a non-http job link` |

---

## Berikutnya
- **Deploy career-service + route Caddy**, supaya halaman ini berfungsi di production.
- **PR 2 backend + UI:** tahapan custom per lamaran di halaman detail.
- **Kanban** (kolom per status, drag untuk ganti status) dan **dashboard dengan data asli** (menggantikan "Demo data").
