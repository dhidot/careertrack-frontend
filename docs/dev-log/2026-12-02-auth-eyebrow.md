# Label baru di halaman login, register, dan verifikasi

**Tanggal:** 2 Desember 2026
**Branch:** `feat/auth-eyebrow`

| Halaman | Sebelum | Sesudah |
|---|---|---|
| Register | GET STARTED — 01 | GET STARTED |
| Login | WELCOME BACK — 02 | GOOD TO SEE YOU |
| Verifikasi email | ACCOUNT ACTIVATION — 03 | ACCOUNT ACTIVATION |

Label sekarang berbentuk pil dengan titik lime berdenyut, seperti di landing page.
Teks login diganti karena judul di bawahnya sudah "Welcome back".

Ketiga halaman memakai komponen `AuthEyebrow`, jadi gayanya cukup diubah di satu tempat.
Titik disembunyikan dari pembaca layar, dan tidak bergerak kalau pengguna mematikan animasi.
