# UI tahapan custom di halaman detail lamaran (P5, PR 2 frontend)

**Tanggal:** 30 November 2026
**Branch:** `feat/application-steps-ui`
**Bergantung pada:** career-service `feat/application-steps` (endpoint `/steps`). **Merge backend dulu**, tunggu ter-deploy, baru merge PR ini.

---

## Jadi, sebenarnya ini ngapain?

Halaman detail lamaran sekarang punya kartu **Steps**, berisi tahapan rekrutmen yang kamu susun sendiri per lamaran:

```
1. ● Psychotest                       [Passed ▾]  ↑ ↓  Edit  Delete
2. ● HR interview                     [In progress ▾]
     Wed, 3 Dec, 09:00 · https://meet.example.com/x
     Bring KTP and CV
3. ○ User interview                   [Not started ▾]
```

| Aksi | Cara |
|---|---|
| Tambah tahap | **Add step**: nama, progres, jadwal, tempat/link, catatan |
| Update progres | Dropdown langsung di setiap tahap (aksi paling sering) |
| Ubah detail | **Edit** |
| Urutkan ulang | Tombol **↑ / ↓** |
| Hapus | **Delete**, lalu konfirmasi "Delete Psychotest?" |

**Saran status, bukan perubahan otomatis.** Kalau kamu menandai tahap *Failed* sementara lamaran masih berjalan, muncul banner:

> Psychotest is now failed. Mark this application as **Rejected**? [Mark as Rejected] [Not now]

Kalau tahap mulai berjalan atau lulus saat status masih Wishlist/Applied, sarannya **In process**. Status utama **hanya berubah kalau kamu klik**, sesuai keputusan produk: gagal di satu tahap belum tentu berarti lamarannya berakhir.

Riwayat juga ikut mencatat: "Step added: Psychotest", "Psychotest: Not started → Passed", "Steps reordered".

---

## Yang berubah

| File | Isi |
|---|---|
| BFF `career/[...path]/route.ts` | Allowlist `steps`, `steps/order`, `steps/{uuid}` (+ `DELETE` hanya di route ini, query `version` saja, tanpa body) |
| `career-client.ts` | `listSteps`, `addStep`, `updateStep`, `removeStep`, `reorderSteps`; 404 "Step not found" dibedakan dari lamaran yang hilang |
| `types.ts` | Skema tahap, label progres, event riwayat baru |
| `lib/step-suggestion.ts` | `suggestStatus` (aturan saran) + konversi jadwal `datetime-local` ↔ ISO |
| `components/step-form.tsx` | Form tahap (validasi sama dengan backend) |
| `components/steps-panel.tsx` | Kartu Steps |
| `application-detail.tsx` | Memasang kartu Steps, deskripsi event tahap di riwayat, refresh riwayat setelah perubahan tahap |

---

## Keputusan teknis dan alasannya

### 1. Urutkan ulang dengan tombol ↑/↓, bukan drag
Tombol bisa dipakai dari keyboard dan screen reader, serta mudah di HP. Setiap klik mengirim **urutan lengkap**. Kalau ada tahap yang ditambah dari tab lain, backend membalas 409, lalu UI menampilkan "changed elsewhere" dan tombol **Reload steps**. Drag-and-drop disimpan untuk Kanban.

### 2. Jadwal: zona waktu browser ↔ ISO UTC
`<input type="datetime-local">` tidak punya zona waktu. Form mengubahnya ke ISO UTC sebelum dikirim (`2026-12-03T09:00` WIB → `2026-12-03T02:00:00Z`), lalu kembali ke waktu lokal saat ditampilkan. Ada test yang memastikan konversi bolak-baliknya tidak bergeser.

### 3. Lokasi dirender sebagai link hanya kalau http(s)
Lokasi boleh berupa alamat biasa ("Gedung A lt. 5") atau link meeting. Hanya yang diawali `http://` atau `https://` yang menjadi `<a>` (dengan `rel="noopener noreferrer nofollow"`). `javascript:` tetap tampil sebagai teks biasa.

### 4. Perubahan tahap tidak membuat halaman detail "basi"
Backend tidak menaikkan `version` lamaran saat tahap berubah. Jadi setelah menambah tahap, tombol ganti status dan saran status tetap bekerja dengan versi yang dipegang halaman, tanpa 409 palsu. Setelah perubahan tahap, yang dimuat ulang hanya **riwayat**.

### 5. Hapus dengan konfirmasi di tempat
Konfirmasi tampil di baris itu sendiri ("Delete Psychotest?" / "Keep"), bukan `window.confirm` yang menghentikan halaman. Penghapusan mengirim `version` tahap, jadi tahap yang sudah diubah di tab lain tidak terhapus tanpa sadar.

---

## Verifikasi

- `tsc`, `eslint`, dan `next build` bersih.
- **Test: 270/270** (sebelumnya 252, +18):
  - **Saran status (5):** Failed → Rejected; mulai/lulus → In process; tidak ada saran kalau status sudah cocok atau lamaran sudah selesai; jadwal bolak-balik tanpa bergeser; jadwal kosong atau tidak valid.
  - **Kartu Steps (9):** urutan + jadwal + link aman; lokasi `javascript:` bukan link; validasi lalu tambah; ganti progres → banner saran → **status hanya berubah saat diklik**; tidak ada saran kalau status sudah cocok; ↑/↓ mengirim urutan lengkap; hapus butuh konfirmasi + versi; conflict → Reload steps; batas 30 tahap.
  - **BFF (2):** route tahap + DELETE hanya membawa `version` dan tanpa body; DELETE di route lain → 405; DELETE beda origin → 403; GET `steps/order` → 405.
  - **Client (2):** DELETE dengan query version; "Step not found" dibedakan.

### Cek balik (mutasi)
| Mutasi | Test yang gagal |
|---|---|
| Status diubah otomatis saat tahap gagal | `changes a step's progress and suggests Rejected without changing the status itself` |
| Lokasi dirender sebagai link tanpa cek protokol | `never renders a non-http location as a link` |
| DELETE diizinkan di semua route | `rejects DELETE outside step routes and cross-origin step deletes` |

---

## Berikutnya
- Kanban: kolom per status, drag untuk ganti status, kartu menampilkan tahap berjalan (misalnya "Psikotes 2/6").
- Dashboard dengan data asli.
