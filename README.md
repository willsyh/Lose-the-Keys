# Lose the Keys

Game puzzle berbasis grid untuk **Gamitek Game Jam 2026 — tema "Lose to Win"**.

Kamu punya empat tombol arah. Untuk keluar dari tiap ruangan, kamu harus **menyerahkan** tombol-tombol itu ke mesin: rakit dan tembok. Setiap tombol yang diserahkan tidak bisa kamu pakai lagi, dan sejak itu tombol tersebut hanya menggerakkan mesinnya. Kehilangan kendali justru jadi jalan untuk menang.

![Menu utama](screenshots/01-menu.png)

## Cara Main

1. Jalan ke **soket** (lingkaran berwarna).
2. Tekan **Spasi**, lalu pilih tombol arah yang mau diserahkan.
3. Tombol itu sekarang menggerakkan mesin berwarna sama. Kamu sendiri tidak bisa lagi bergerak ke arah itu.
4. Capai **pintu kuning** untuk menyelesaikan level.

| Menyerahkan tombol | Tombol → sekarang menggerakkan rakit |
|---|---|
| ![Memilih tombol yang diserahkan](screenshots/02-serahkan-tombol.png) | ![Rakit dikendalikan tombol kanan](screenshots/03-mengendalikan-rakit.png) |

### Mesin

- **Rakit**: hanya bisa bergerak di air. Bisa dinaiki untuk menyeberang.
- **Tembok**: hanya bisa bergerak di lantai. Dipakai untuk membuka atau menutup jalan.

### Bencana

Bencana berjalan teratur (deterministik), jadi tetap bisa dipecahkan sebagai puzzle. Penghitung di pojok kanan atas menunjukkan sisa langkah sebelum bencana berikutnya.

- **Banjir**: setiap beberapa langkah, satu baris dari bawah berubah jadi air.
- **Api**: menjalar ke lantai di sebelahnya, lalu meninggalkan abu. Penghalang kayu ikut terbakar, sehingga jalan baru terbuka.

| Banjir (level 5) | Api (level 8) |
|---|---|
| ![Level banjir](screenshots/04-banjir.png) | ![Level api](screenshots/05-api.png) |

## Kontrol

| Tombol | Fungsi |
|---|---|
| ← ↑ ↓ → / W A S D | Bergerak |
| Spasi | Serahkan tombol (di soket) / diam satu langkah (di level bencana) |
| Z / Backspace | Undo |
| R | Ulangi level |
| M | Suara on/off |
| Esc | Kembali ke menu |

Progres level tersimpan otomatis di browser (localStorage).

## Menjalankan

Tidak perlu instalasi atau build. Buka `index.html` di browser modern (Chrome, Edge, Firefox).

Semua grafis dan suara dibuat lewat kode (canvas + Web Audio), tanpa file aset.

## Struktur Proyek

| File | Isi |
|---|---|
| [index.html](index.html) | Halaman dan canvas 960×540 |
| [game.js](game.js) | Tampilan, input, audio, animasi |
| [logic.js](logic.js) | Logika puzzle murni (gerak, mesin, banjir, api) |
| [levels.js](levels.js) | 10 level dalam bentuk peta teks |
| [text.js](text.js) | Semua teks yang tampil di dalam game |

## Catatan

Teks dalam game yang masih bertanda `[ ... ]` (lihat screenshot) adalah placeholder. Sesuai aturan lomba, teks tersebut ditulis sendiri oleh tim di [text.js](text.js) dan [levels.js](levels.js).
