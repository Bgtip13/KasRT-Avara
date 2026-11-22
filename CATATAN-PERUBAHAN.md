# Catatan perubahan

## Tampilan baru (mengikuti video referensi), APK dan web warga
Hanya tampilan yang berubah: tidak ada perubahan server (`convex/`), skema, atau dependensi baru.
1. Bangun ulang aplikasi native (`eas build`). `app.json` berubah (latar splash native jadi putih), jadi tidak cukup OTA update.
2. Versi web warga: unggah ulang `warga-web/index.html` ke hosting seperti biasa.

| Bagian | Perubahan |
|---|---|
| Splash | Latar putih, logo membal, garis dan pita diagonal menyapu layar, lalu wordmark KasRT |
| Login & PIN (termasuk PIN baru) | Gradasi teal ke navy, judul besar, tombol bulat; papan PIN berbahan kaca |
| Beranda staf | Kepala navy: sapaan, tab kas dengan saldo, saldo besar, 4 ubin aksi cepat; lembar putih: ringkasan bulan ini (bilah segmen per kas), transaksi dikelompokkan per tanggal, per jenis kas, tren 6 bulan, acara berikutnya |
| Beranda warga | Kepala yang sama dengan tunggakan besar dan ubin Bayar QRIS / Riwayat / Acara / Akun; rincian per kas; pembayaran terbaru |
| Bilah tab | Pil kaca melayang + tombol bulat di kanan (staf: Catat baru; warga: Bayar QRIS) |
| Layar lain | Header navy, isi di lembar putih bersudut bulat; kartu, tombol, kolom isian, dan chip lebih membulat. Transaksi dan riwayat dikelompokkan per tanggal dengan subtotal |
| Web warga | Tampilan disamakan dengan APK: login gradasi, kepala gelap + lembar putih, bilah tab kaca melayang. Logika login/PIN/QRIS tidak diubah |

Gradasi dibuat tanpa pustaka tambahan (pita warna bertumpuk di `src/ui.tsx`, komponen `Gradasi`), jadi tampil sama di APK dan web.

## Cara memasang
1. `npx convex deploy` (atau `npx convex dev`). Skema berubah: peran `warga`, field `users.wargaId`, index `users.by_warga` dan `pembayaran.by_warga`, modul baru `akun.ts`. Data lama tetap valid.
2. Bangun ulang aplikasi native (`eas build`). `app.json` berubah (splash, ikon), jadi tidak cukup OTA update. Tidak ada dependensi baru.
3. Login sebagai admin, buka Lainnya > Pengguna & peran > "Buat akun semua warga" (atau buat satu per satu).

## Peran
| Peran | Akses |
|---|---|
| Admin (pemilik aplikasi) | Semua |
| Petugas kas | Catat pembayaran/pengeluaran untuk kas yang ditugaskan, lihat laporan |
| Pengawas (RT) | Lihat semua data dan laporan, tanpa mengubah |
| Warga | Hanya tunggakan, riwayat pembayaran rumahnya sendiri, daftar acara |

Akun warga dihubungkan ke satu data warga (`users.wargaId`). Query data seluruh RT sekarang menolak akun warga di sisi server.

## Impor laporan lama, pengguna & peran, kalender tanggal
- **Impor laporan lama** (Lainnya > Impor laporan lama, khusus admin): pembayaran dan pengeluaran dari Excel, CSV, atau Google Sheet. Header pembayaran: `tanggal | no_rumah | nama | kas | jumlah | metode | catatan`. Header pengeluaran: `tanggal | kas | keterangan | jumlah`. Ada pratinjau dan daftar baris bermasalah sebelum impor. Tidak mengubah tagihan/tunggakan. Baris yang persis sama dengan data yang ada dilewati, jadi file yang sama aman diimpor ulang. Transaksi impor bernomor kuitansi `IM-...`. Sesuaikan saldo awal kas lebih dulu bila sudah mencakup transaksi lama.
- **Pengguna & peran** dipecah jadi 3 opsi: Buat akun pengurus, Buat akun warga, Daftar pengguna (cari + filter per peran, menu aksi muncul saat baris diketuk).
- **Kolom tanggal** di Catat pembayaran, Catat pengeluaran, dan Acara kini membuka kalender pop-up bawaan aplikasi (tanpa dependensi baru).
- Fungsi server baru: `transaksi.imporBayar`, `transaksi.imporKeluar`. Jalankan `npx convex deploy`. Tidak ada perubahan skema dan tidak ada dependensi baru.
