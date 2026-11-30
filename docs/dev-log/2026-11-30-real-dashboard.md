# Dashboard dengan data asli (P5)

**Tanggal:** 30 November 2026
**Branch:** `feat/real-dashboard` (dibuat **di atas** `feat/applications-board`)
**Bergantung pada:** career-service `feat/dashboard` (`GET /api/career/dashboard`).

**Urutan merge:**
1. career-service `feat/dashboard`, lalu tunggu deploy.
2. frontend `feat/applications-board` (Kanban; PR-nya belum dibuat).
3. frontend `feat/real-dashboard`. Setelah Kanban di-merge, PR ini hanya berisi perubahan dashboard.

---

## Jadi, sebenarnya ini ngapain?

Halaman **Overview** tidak lagi menampilkan "Demo data". Semua angkanya sekarang dihitung dari lamaranmu sendiri:

```
Welcome back, dhito                         [Open board] [Add application]

┌ Active ─────┐ ┌ In progress ┐ ┌ Offers ────┐ ┌ Response rate ─┐
│ 11          │ │ 6           │ │ 1          │ │ 60%            │
│ 3 sent in   │ │ Applied or  │ │ Waiting for│ │ 6 of 10 sent   │
│ last 7 days │ │ in process  │ │ your answer│ │ got a reply    │
└─────────────┘ └─────────────┘ └────────────┘ └────────────────┘

Pipeline                      Upcoming (next 14 days)
Wishlist    1 ▇               Tue, 2 Dec  09:00  HR interview
Applied     4 ▇▇▇▇▇▇▇▇            Bank B · Backend Engineer
In process  2 ▇▇▇▇                https://meet.example.com/x
...                           +2 more in the next 14 days

                              Recent activity
                              Status: Applied → In process
                              Bank B · Backend Engineer · 3 hours ago
```

| Bagian | Isi |
|---|---|
| **Angka utama** | Lamaran aktif (+ jumlah yang dikirim 7 hari terakhir), sedang berjalan, offer, response rate |
| **Pipeline** | Jumlah lamaran aktif per status |
| **Upcoming** | Tahap terjadwal 14 hari ke depan (interview, tes), klik untuk membuka lamarannya, plus link meeting |
| **Recent activity** | 6 kejadian terakhir di semua lamaran, dengan nama perusahaan dan "3 hours ago" |

User baru melihat sambutan "Your journey starts here" dan tombol **Add your first application**, bukan deretan angka nol.

---

## Keputusan teknis dan alasannya

### 1. Angka ditampilkan sebagai stat tile, pipeline sebagai bar satu warna
Mengikuti panduan visualisasi data:
- Angka tunggal paling jelas sebagai **angka besar + keterangan**, bukan chart.
- Pipeline hanya satu seri data (jumlah per status), jadi bar memakai **satu warna** tanpa legenda.
- Jumlahnya ditulis langsung di samping label, dengan warna teks biasa, bukan warna bar. Bar sendiri disembunyikan dari screen reader, karena angkanya sudah dibacakan.
- Warna biru/hijau/merah **tidak** dipakai untuk bar, karena warna itu sudah punya arti (status tahapan). Pipeline memakai warna utama aplikasi.

### 2. Response rate "—", bukan "0%"
Kalau belum ada lamaran yang dikirim, response rate memang **tidak ada**, bukan nol. "0%" akan terbaca seperti "tidak ada yang membalas". Definisinya ditulis sebagai keterangan di bawah angka ("6 of 10 sent got a reply") supaya bisa dicek sendiri. Detail definisinya ada di dev-log career-service.

### 3. Refresh di belakang layar tidak menghapus tampilan
Dashboard dimuat ulang saat kamu kembali ke tab. Kalau refresh itu gagal (misalnya sinyal putus sebentar), angka terakhir **tetap tampil**, bukan diganti layar error. Layar error hanya muncul kalau pemuatan pertama gagal.

### 4. Satu fungsi untuk kalimat riwayat
"Status: Applied → In process" sekarang dibuat oleh `describeEvent()` di `lib/timeline-text.ts`, dipakai bersama oleh riwayat di halaman detail dan aktivitas di dashboard. Waktu relatif ("3 hours ago", "yesterday", "in 2 days") memakai `Intl.RelativeTimeFormat` bawaan browser, tanpa library tambahan.

### 5. Data contoh dihapus
`dashboard-mock.ts` dan tipe lamanya dihapus. Skeleton loading tidak lagi punya tempat untuk badge "Demo data".

---

## Verifikasi

- `tsc`, `eslint`, dan `next build` bersih.
- **Test: 311/311** (+10 dari branch Kanban yang menjadi dasar):
  - `dashboard-overview.test.tsx` (9): sapaan + link; angka dari API; "—" saat belum ada yang dikirim; satu bar per status (bar terpanjang = jumlah terbesar, status kosong tanpa bar); agenda + link aman + "+2 more"; lokasi `javascript:` bukan link; aktivitas + waktu relatif; bagian kosong; sambutan user baru.
  - `dashboard.test.tsx` (4): skeleton lalu angka; error + Try again; **refresh gagal tetap menampilkan angka terakhir**; redirect login.
  - `timeline-text.test.ts` (2): kalimat event; waktu relatif.
  - BFF (1): `dashboard` tanpa query parameter; POST → 405.

### Cek balik (mutasi)
| Mutasi | Test yang gagal |
|---|---|
| Response rate kosong ditampilkan "0%" | `shows a dash, not 0%, when nothing was sent yet` |
| Refresh gagal menghapus angka | `keeps showing the last numbers if a background refresh fails` |
