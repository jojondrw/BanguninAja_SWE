# Daftar istilah

Arti istilah yang muncul di aplikasi dan dokumen BanguninAja, disusun dari yang paling sering dipakai.

## Analisis lokasi

| Istilah | Arti |
|---|---|
| Skor lokasi | Angka 0 sampai 100 yang menunjukkan seberapa layak sebuah titik untuk jenis bangunan yang dipilih. Dihitung dari lima dimensi. |
| Dimensi | Satu kelompok penilaian: Fisik dan Lingkungan, Infrastruktur dan Akses, Demografi dan Sosial, Pasar dan Kompetisi, serta Finansial Proyek. Setiap dimensi punya skor 0 sampai 100 dan alasan tertulis. |
| Profil bangunan | Jenis bangunan yang dinilai: Perumahan, Rumah sakit, Pusat belanja, atau Tempat hiburan. Tiap profil punya bobot dimensi sendiri. |
| Bobot | Seberapa besar satu dimensi memengaruhi skor akhir. Bobot dipelajari dari 1.489 titik sampel di seluruh Indonesia, dengan batas minimal 10% per dimensi. |
| Persentil | Posisi sebuah nilai dibanding titik lain. Persentil 90 berarti lebih baik dari 90% titik sampel. Dipakai untuk mengubah data mentah menjadi skor 0 sampai 100. |
| Skor minimum | Batas 50 yang diambil dari median 1.489 titik sampel. Di bawah 35 rendah, 35 sampai 49 di bawah minimum, 50 sampai 64 cukup, 65 ke atas tinggi. Dasarnya di [skor-minimum.md](../pengujian/skor-minimum.md). |
| Perlu kajian risiko fisik | Kesimpulan untuk lokasi yang skornya sudah 50 ke atas, tetapi skor Fisik dan Lingkungannya di bawah 34. |
| Penanda risiko | Peringatan bahaya (misalnya banjir atau gempa bumi) yang tampil terpisah dari skor. Skor tinggi tetap bisa disertai penanda risiko. |
| Simulasi | Penanda bahwa angka berasal dari data cadangan, bukan model atau data resmi. Muncul bila layanan skor mati atau data resmi tidak tersedia. |
| R² | Ukuran seberapa baik model cocok dengan data, dari 0 sampai 1. R² 0,72 berarti model menjelaskan sekitar 72% perbedaan antar lokasi. |

## Sumber data

| Istilah | Arti |
|---|---|
| InaRISK | Data bahaya bencana nasional dari BNPB. |
| ZNT | Zona Nilai Tanah, perkiraan harga tanah per meter persegi dari ATR/BPN. |
| RDTR | Rencana Detail Tata Ruang, aturan peruntukan lahan. Versi digital resminya baru tersedia untuk 11 kabupaten/kota. |
| WorldPop | Data sebaran penduduk berbentuk peta per sel. |
| OSM | OpenStreetMap, sumber data jalan, simpul transit, dan fasilitas. |
| IKK | Indeks Kemahalan Konstruksi dari BPS, perbandingan biaya membangun antar daerah. |

## Manajemen proyek

| Istilah | Arti |
|---|---|
| RAB | Rencana Anggaran Biaya, daftar pekerjaan beserta biayanya. |
| Progres berbobot | Persentase kemajuan proyek yang dihitung menurut nilai pekerjaan (bobot RAB), bukan rata-rata biasa. |
| Kurva S | Grafik progres rencana dibanding realisasi dari waktu ke waktu. Bentuknya mirip huruf S. |
| Termin | Pembayaran bertahap kepada kontraktor setelah progres tertentu tercapai. |
| Retensi | Sebagian pembayaran yang ditahan sampai masa pemeliharaan selesai. |
| Adendum | Perubahan resmi pada kontrak, misalnya penambahan atau pengurangan pekerjaan. |

## Bukti digital

| Istilah | Arti |
|---|---|
| EvidenceRegistry | Kontrak pintar yang mencatat sidik jari (hash) laporan atau pembayaran, supaya perubahan diam-diam bisa ketahuan. |
| Sepolia | Jaringan uji Ethereum. Pencatatan di sini belum memakai uang sungguhan. |
| Bukti upah minimum | Bukti kriptografis bahwa seluruh pekerja dibayar tidak di bawah upah minimum, tanpa membuka gaji tiap pekerja. |
