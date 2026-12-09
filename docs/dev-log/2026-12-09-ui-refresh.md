# Tampilan app lebih berwarna

**Tanggal:** 9 Desember 2026
**Branch:** `feat/ui-refresh`

Sebelumnya semua halaman app hampir abu-abu semua. Satu-satunya warna adalah hijau lime. Tujuan perubahan ini: lebih berwarna dan terasa lebih "premium", tapi tetap kalem.

## Yang berubah

**Warna per status lamaran.** Setiap status punya warna sendiri, dipakai di semua halaman:

| Status | Warna |
| --- | --- |
| Wishlist | abu-abu |
| Applied | biru |
| In process | ungu |
| Offer | kuning keemasan |
| Accepted | hijau |
| Rejected | merah |
| Withdrawn | cokelat abu |

Warnanya sengaja agak redup. Di tema gelap warnanya dibuat lebih terang, supaya tetap mudah dibaca.

**Per halaman:**

- **Dashboard:**
  - empat kartu angka punya ikon kecil berwarna;
  - batang Pipeline berwarna sesuai status;
  - jadwal Upcoming tampil sebagai kotak kalender kecil (bulan, tanggal, hari);
  - Recent activity punya titik berwarna;
  - kartu Pipeline tidak lagi memanjang kosong ke bawah.
- **Daftar lamaran:**
  - setiap baris punya kotak berisi huruf pertama nama perusahaan, diwarnai sesuai status;
  - label status punya titik warna.
- **Board:**
  - setiap kolom punya garis tipis berwarna di atas dan titik warna di judul;
  - kartu sedikit terangkat saat disorot mouse.
- **Detail lamaran:** titik di History diwarnai sesuai status barunya.
- **Semua kartu:** bayangan halus dan sedikit kilau di bagian atas (kelas `surface`).
- **Background:** cahaya samar lime dan ungu di bagian atas halaman. Header dibuat sedikit transparan supaya cahayanya terlihat.
- **Sidebar:** halaman yang sedang dibuka ditandai garis kecil di kiri, dan ikonnya ikut berwarna.

**Perbaikan bug:** judul di header atas selalu tertulis "Overview" di semua halaman. Sekarang judulnya mengikuti halaman: Applications, Calendar, My CV, dan seterusnya.

## Teknis

- Warna status disimpan sebagai variabel CSS `--status-*` di `packages/ui/src/styles/globals.css`, untuk tema terang dan gelap. Variabel ini didaftarkan ke Tailwind (`--color-status-*`), jadi kelas seperti `bg-status-offer/10` bisa langsung dipakai.
- `features/applications/lib/status-tone.ts` adalah satu-satunya tempat yang memetakan status ke kelas warna. Kalau warna mau diganti, cukup ubah variabel CSS-nya.
- Nama kelas ditulis lengkap, tidak dirangkai dari potongan teks, supaya Tailwind bisa menemukannya saat build.
- `surface` adalah `@utility` di `app/globals.css`. Bayangan dan kilaunya diambil dari variabel `--card-shadow` dan `--card-sheen`, yang nilainya berbeda untuk tema terang dan gelap.
- Komponen baru `CompanyMark` menampilkan huruf pertama nama perusahaan. Komponen ini diberi `aria-hidden`, karena pembaca layar sudah membaca nama perusahaannya di baris yang sama.
- Fungsi `sectionTitle()` di `app-header.tsx` memilih judul header dari path halaman. Contoh: `/cvs` tidak dianggap sama dengan `/cv`.
- Animasi kecil (kartu board terangkat) tidak berjalan kalau user memilih "reduce motion" di pengaturan perangkatnya.

## Verifikasi

- `vitest run`: 454 tes lulus (sebelumnya 448).
- Tes baru:
  - setiap status punya warna yang berbeda;
  - titik di riwayat berwarna sesuai status;
  - label status memakai warna yang benar;
  - kotak huruf perusahaan menampilkan huruf yang benar;
  - judul header benar untuk setiap halaman.
- `tsc --noEmit`, `eslint`, dan `next build` bersih.
- Dicek lewat screenshot semua halaman app (dashboard, daftar, board, detail, kalender, template, CV, settings), di tema terang dan gelap. Datanya dari backend tiruan di laptop.
