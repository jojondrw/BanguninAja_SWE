# Tindak lanjut masukan uji pengguna

Masukan dari 30 responden ([hasil lengkap](uji-pengguna.md)) dikelompokkan menjadi lima tema.
Tabel ini mencatat tindakan dan statusnya per 20 Desember 2026.

| Tema masukan | Jumlah | Tindakan | Status |
|---|---|---|---|
| Istilah teknis kurang dijelaskan | 3 | Daftar istilah di [istilah.md](../panduan/istilah.md). Selanjutnya, tooltip penjelasan di kartu dimensi dan penanda risiko. | Daftar istilah sudah ada, tooltip di aplikasi belum |
| Bingung mulai dari mana di peta | 2 | Panduan [langkah pertama](../panduan/langkah-pertama.md). Selanjutnya, petunjuk awal di halaman Analisis Lokasi. | Panduan sudah ada, petunjuk di aplikasi belum |
| Terlalu banyak menu dan fitur | 2 | Tampilkan menu sesuai peran dan ringkas kelompok menu untuk pengguna baru. | Belum dikerjakan |
| Kinerja lambat | 2 | Aplikasi demo berjalan di satu laptop lewat tautan daring, jadi keluhan ini belum bisa dipisahkan dari koneksi. Evaluasi lokasi tercatat sekitar 2,1 detik per titik pada system test. Ukur ulang di server yang terpisah dari laptop pengembangan. | Belum diukur ulang |
| Tampilan di ponsel | 1 | Skenario AT-14 lulus pada lebar 390 px. Periksa ulang di perangkat nyata dan beberapa ukuran layar. | Perlu dicek ulang |

## Urutan pengerjaan yang diusulkan

1. Petunjuk awal di halaman Analisis Lokasi dan tooltip istilah, karena paling sering disebut dan
   paling murah dikerjakan.
2. Pengukuran ulang kinerja di server terpisah.
3. Penyederhanaan menu untuk pengguna baru.
4. Pemeriksaan ponsel di perangkat nyata.

Setelah perbaikan, uji pengguna diulang dengan pengembang properti agar hasilnya lebih mewakili
calon pengguna.
