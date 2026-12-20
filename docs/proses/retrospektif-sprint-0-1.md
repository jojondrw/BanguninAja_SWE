# Retrospektif sprint 0 dan 1

Catatan ini disusun dari riwayat commit, [jadwal](jadwal.md), dan
[daftar risiko](../analisis/risiko-keamanan.md).

## Sprint 0: eksplorasi data (7 sampai 14 September 2026)

### Yang berjalan baik
- Sekitar 25 GB data dari lebih dari 40 dataset nasional (BPS, InaRISK, ZNT, RDTR, OSM, WorldPop) berhasil
  dikumpulkan dengan 15 skrip Python buatan tim.
- Data yang akhirnya dipakai, sekitar 18 GB, diringkas menjadi satu bundle 267 MB, sehingga layanan penilaian
  bisa berjalan tanpa mengunduh ulang sumber aslinya.

### Yang kurang
- Situs RDTR resmi mati, sehingga RDTR asli hanya didapat untuk 11 kabupaten/kota.
- Portal InaRISK mewajibkan akun, jadi tim berpindah ke layanan terbuka BNPB.
- Sekitar 4% Zona Nilai Tanah kosong atau rusak.
- Kegiatan sprint ini tidak tercatat di repositori aplikasi (nol commit), karena datanya dikerjakan di
  repositori terpisah. Akibatnya kontribusi sprint ini sulit ditelusuri dari riwayat commit.

### Tindakan berikutnya
- Regulasi dipisah dari skor, dan data simulasi diberi penanda `is_simulated` yang tampil di antarmuka.
- Zona tanah yang kosong dianggap "tidak diketahui", bukan diisi tebakan.
- Keterbatasan RDTR disebutkan terbuka di laporan dan presentasi.

## Sprint 1: fondasi (14 sampai 28 September 2026)

### Yang berjalan baik
- Kerangka dikerjakan paralel per orang: kerangka API dan koneksi database, migrasi skema dan seed, autentikasi
  dengan access dan refresh token, hak akses per peran dan per proyek, kerangka frontend, modul proyek, data
  master, keuangan, dan evaluasi lokasi.
- Aturan arsitektur, skema, tampilan, dan peran ditulis di `docs/requirements` sejak awal, sehingga pola
  controller, service, dan repository per fitur seragam di semua modul.
- Pembagian per vertikal (satu orang memegang satu fitur dari backend sampai tampilan) membuat 16 commit
  masuk dalam dua minggu.

### Yang kurang
- Rencana tim tanggal 21 September menargetkan semua tugas selesai pada 27 September, tetapi aplikasi baru
  terintegrasi dan bisa didemokan pada 3 Oktober, terlambat 6 hari.
- Pekerjaan awal dikerjakan di laptop masing-masing lalu dicatat ke repositori per paket kerja, sehingga
  kontribusi tidak tampak merata di riwayat commit.
- Ada jeda tanpa commit pada 28 September sampai 1 Oktober, lalu pekerjaan menumpuk dalam beberapa hari.
- Integrasi antarmodul baru terlihat di akhir sprint, karena tiap orang memegang fitur yang saling terhubung
  (misalnya proyek, tagihan, dan keuangan).

### Tindakan berikutnya
- Setiap perubahan masuk lewat cabang dan pull request, dan pengecekan otomatis (CI) mulai dipasang di sprint
  berikutnya.
- Integrasi dicek lebih sering, tidak menunggu akhir sprint.
