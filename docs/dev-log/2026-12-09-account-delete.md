# Halaman Account settings: unduh data dan hapus akun

**Tanggal:** 9 Desember 2026
**Branch:** `feat/account-delete`

Bagian terakhir dari fitur "hapus akun + ekspor data". Backend-nya ada di career-service (`feat/account-data`) dan auth-service (`feat/account-delete`).

## Yang berubah

- **Menu profil** punya item baru, "Account settings", yang membuka `/settings`.
- **Halaman `/settings`** punya dua bagian:
  - **Download your data:** satu file JSON berisi akun, lamaran, tahap, catatan, riwayat, template, dan isi CV builder. File PDF CV tidak ikut. User diarahkan ke halaman CV untuk mengunduhnya.
  - **Delete account:**
    - daftar apa saja yang akan terhapus;
    - catatan bahwa salinan di backup terhapus otomatis dalam 30 hari;
    - kolom password dan centang "I understand...".
    - Tombol hapus baru aktif setelah keduanya diisi.
- **Setelah akun terhapus:**
  - tab lain di browser yang sama ikut keluar;
  - user dibawa ke `/login?deleted=1` dengan pesan "Your account has been deleted".
- **Privacy Policy, bagian 7:** kalimat "coming soon" diganti dengan penjelasan bahwa user bisa mengunduh data dan menghapus akun sendiri lewat Account settings.

## Route BFF baru

| Route | Fungsi |
| --- | --- |
| `GET /api/v1/account/export` | Memanggil ekspor auth dan career **bersamaan**, lalu menggabungkannya: `{ exportedAt, account, career }` |
| `POST /api/v1/account/delete` | Meneruskan password ke auth dengan token user. Kalau berhasil, cookie sesi dihapus. |

**Aturan ekspor:**

- Kalau salah satu bagian gagal, hasilnya error (502). User tidak pernah menerima file setengah jadi.
- Kalau token ditolak, hasilnya 401. Browser lalu mencoba sekali lagi setelah memperbarui sesi.

**Aturan hapus akun:**

- Hanya menerima permintaan dari situs sendiri (cek `Origin`).
- Body hanya boleh berisi `password`. Field lain ditolak.
- Kalau auth menjawab 400 (password salah, atau akun admin) atau 503 (career gagal), pesan dari auth diteruskan ke user. Cookie **tidak** dihapus, karena akunnya masih ada.

## Teknis

- `account-client.ts`:
  - Kalau dapat 401, memperbarui sesi sekali lalu mencoba lagi, sama seperti `career-client`.
  - File JSON dibuat di browser (`Blob`), lalu diunduh dengan nama `careertrack-data-YYYY-MM-DD.json`.
- Setelah hapus, halaman pindah dengan `window.location.replace`, bukan router Next.js. Dengan begitu semua data di memori ikut hilang, dan tombol Back tidak kembali ke halaman yang butuh login.
- Navigasi panah di menu profil sekarang mencari semua `[role=menuitem]`, termasuk link. Sebelumnya hanya tombol.

## Verifikasi

- `vitest run`: 448 tes lulus (sebelumnya 433).
- Tes baru:
  - **route ekspor:** gabungan data, token diteruskan, 401, tidak pernah kirim setengah file, gateway mati;
  - **route hapus:** token dan password diteruskan, cookie dihapus, origin/sesi/password kosong/field tambahan ditolak, pesan auth diteruskan tanpa menghapus cookie, 429/401/500;
  - **halaman settings:** unduh berhasil/gagal, tombol hapus terkunci sampai password dan centang diisi, alur hapus berhasil, password salah;
  - **menu profil:** link Account settings, navigasi panah dengan 3 item;
  - **pesan** `?deleted=1`.
- `tsc --noEmit`, `eslint`, dan `next build` bersih.

## Deploy

Merge paling akhir, setelah career dan auth live.
