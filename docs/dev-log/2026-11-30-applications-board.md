# Kanban board lamaran (P5)

**Tanggal:** 30 November 2026
**Branch:** `feat/applications-board`
**Bergantung pada:** career-service `feat/board-and-progress` (endpoint `/applications/board` + `progress` di daftar). **Merge backend dulu**, tunggu ter-deploy, lalu merge PR ini.

---

## Jadi, sebenarnya ini ngapain?

Halaman Applications sekarang punya dua tampilan, **List** dan **Board**, yang bisa ditukar lewat tombol di kanan atas.

**Board** (`/applications/board`) menampilkan lamaran aktif sebagai kartu dalam 7 kolom status:

```
Wishlist(2)  Applied(60)        In process(3)          Offer(1)   Accepted  Rejected  Withdrawn
┌─────────┐  ┌───────────────┐  ┌──────────────────┐
│ Bank B  │  │ Startup C     │  │ Bank D           │
│ Backend │  │ Frontend Dev  │  │ Data Engineer    │
│         │  │ ● HR int. 1/3 │  │ ● Stopped at MCU │   ← chip progres tahapan
└─────────┘  └───────────────┘  └──────────────────┘
```

- **Drag kartu ke kolom lain untuk mengganti status.** Kartu langsung pindah. Kalau server menolak (misalnya lamaran sudah diubah di device lain), kartu kembali ke posisi semula dan muncul pesan + tombol **Reload board**.
- **Chip progres tahapan** di setiap kartu memakai warna yang sama dengan tracker: biru = tahap berjalan/berikutnya, merah = berhenti di tahap gagal, hijau = semua selesai. Chip yang sama juga muncul di tampilan **List**.
- Klik kartu untuk membuka detail.
- Kolom menampilkan 50 kartu terbaru. Kalau lebih, muncul "Showing the newest 50 of 60. See all in the list view."
- Lamaran yang diarsip tidak muncul di board.

---

## Yang berubah

| File | Isi |
|---|---|
| `components/applications-board.tsx` | Board + drag-and-drop (dnd-kit) |
| `lib/board.ts` | `moveCard` / `replaceCard` / `findCard` (fungsi murni, tidak mengubah data asli) |
| `components/progress-chip.tsx` | Chip progres untuk List dan Board |
| `components/view-switch.tsx` | Tombol List / Board |
| `app/(app)/applications/board/page.tsx` | Route halaman |
| `applications-list.tsx` | Tombol List/Board + chip progres di setiap baris |
| BFF `career/[...path]/route.ts` | `GET applications/board`, hanya meneruskan `perColumn` |
| `types.ts`, `career-client.ts` | Skema `progress` + board, `getBoard()` |
| `package.json` | `@dnd-kit/core@6.3.1` |

---

## Keputusan teknis dan alasannya

### 1. dnd-kit, bukan drag bawaan HTML5
Drag bawaan browser (`draggable` + `ondrop`) **tidak jalan di layar sentuh** dan tidak bisa dipakai lewat keyboard. dnd-kit menyediakan tiga cara:
- **Mouse:** drag baru mulai setelah bergerak 6px, jadi klik biasa tetap membuka detail.
- **Sentuh:** tekan sebentar (200 ms) untuk mulai drag, supaya halaman tetap bisa di-scroll dengan jari.
- **Keyboard:** fokus kartu, Space untuk mengangkat, panah untuk pindah kolom, Space untuk meletakkan, Esc untuk batal. Setiap langkah diumumkan ke screen reader ("Picked up Backend at Bank B", "Moved to Offer").

Yang dipasang hanya `@dnd-kit/core`, karena tidak butuh pengurutan di dalam kolom. Kartu selalu urut berdasarkan aktivitas terbaru.

### 2. Update optimis, dengan pembatalan yang bisa dipercaya
Kartu langsung dipindah di layar sebelum server menjawab, supaya terasa cepat. Board sebelum dipindah disimpan sebagai *snapshot*. Kalau server menolak, board dikembalikan ke snapshot itu.

Snapshot hanya bisa dipercaya kalau `moveCard` **tidak mengubah** board asli. Karena itu fungsi ini selalu membuat salinan, dan ada test khusus yang memastikannya. Mutasi yang mengubah data asli menggagalkan 3 test.

### 3. Pindah kolom = ganti status dengan `version` kartu
Board membawa `version` setiap kartu. Memindahkan kartu memanggil `PATCH /status` dengan versi itu. Kalau lamaran sudah diubah di tempat lain, server membalas 409 dan kartu kembali, jadi tidak ada perubahan yang tertimpa diam-diam.

### 4. Klik setelah drag tidak membuka detail
Di beberapa browser, melepas kartu memicu klik pada link di dalamnya, sehingga halaman pindah ke detail. Klik pertama setelah drop diabaikan.

### 5. Board dimuat ulang saat kembali ke tab
Sama seperti halaman detail. Tidak dijalankan saat sedang drag atau saat perpindahan masih menunggu jawaban server.

### 6. Batasan yang disadari
- Dari keyboard, kartu di board hanya bisa dipindah, tidak bisa dibuka. Membuka detail tetap bisa dari tampilan List (link biasa).
- Test komponen tidak bisa mensimulasikan drag sungguhan, karena jsdom tidak punya layout. Test memanggil handler `onDragEnd` secara langsung, dan logika kita (optimis, versi, pembatalan) teruji penuh. Drag fisiknya perlu dicoba manual di browser dan HP.

---

## Verifikasi

- `tsc`, `eslint`, dan `next build` bersih.
- **Test: 301/301** (sebelumnya 285, +16):
  - `board.test.ts` (4): pindah ke atas kolom tujuan + total dua kolom; drop di kolom yang sama atau kartu tidak dikenal; **board asli tidak berubah**; replace.
  - `applications-board.test.tsx` (6): 7 kolom + total + chip + catatan "newest 1 of 60" + link detail; pindah optimis + versi kartu dikirim; ditolak → kartu kembali + pesan + Reload board; drop di luar/kolom sama/id aneh diabaikan; empty state; redirect login.
  - `progress-chip.test.tsx` (5): empat jenis progres dengan teks dan warnanya; kosong tanpa tahap.
  - BFF (1): board hanya meneruskan `perColumn`; POST → 405.

### Cek balik (mutasi)
| Mutasi | Test yang gagal |
|---|---|
| Kartu tidak dikembalikan saat ditolak | `puts the card back and explains...` |
| `moveCard` mengubah board asli | 3 test (termasuk `never mutates the board...`) |
| Versi kartu tidak dikirim | `moves a card immediately and saves the status with the card's version` |

---

## Coba manual
1. Buka Applications → **Board**.
2. Drag kartu dari Applied ke In process. Kartu langsung pindah, dan setelah reload tetap di sana.
3. Uji konflik: buka detail lamaran yang sama di tab lain, ubah statusnya di sana, lalu drag kartu di tab board. Kartu kembali dan muncul pesan.
4. Di HP atau mode device: tekan kartu sebentar, lalu geser.
5. Keyboard: Tab ke kartu, Space, panah kanan, Space.
