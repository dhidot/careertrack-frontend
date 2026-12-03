# Logout di satu tab berlaku di tab lain

**Tanggal:** 3 Desember 2026
**Branch:** `feat/logout-tabs`

Setelah logout berhasil, tab itu mengirim pesan lewat `BroadcastChannel`.
Tab CareerTrack lain di browser yang sama langsung pindah ke halaman login.

- Berlaku untuk logout biasa dan logout semua perangkat.
- Logout yang gagal tidak mengirim pesan.
- Browser lama tanpa `BroadcastChannel` tetap bekerja seperti sebelumnya.
