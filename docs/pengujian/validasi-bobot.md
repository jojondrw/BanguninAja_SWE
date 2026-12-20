# Validasi bobot skor pada data uji

Dokumen ini mencatat apakah bobot model skor tetap bagus pada titik yang tidak dipakai
untuk belajar. Skripnya `scoring/validate_weights.py`, dijalankan dari folder `scoring`
dengan `python validate_weights.py`. Skrip hanya membaca `model/training_points.csv`
(1.489 titik di 496 kabupaten/kota) dan tidak mengubah berkas apa pun.

## Cara

Di setiap pembagian, tabel persentil dan bobot dihitung ulang hanya dari data latih,
sehingga data uji tidak memengaruhi model.

1. **Acak 80/20, diulang 100 kali.** 80% titik untuk belajar, 20% untuk menguji.
2. **Validasi silang 5 lipatan per wilayah.** Satu kabupaten/kota tidak pernah berada di data
   latih dan data uji sekaligus.
3. **Tanpa dimensi demografi.** Penduduk muncul di target dan di dimensi demografi, jadi
   pemeriksaan ini melihat seberapa banyak R² berasal dari kesamaan itu.

## Hasil (20 Desember 2026)

| Profil | R² latih | R² uji acak 80/20 | R² uji per wilayah | R² uji tanpa demografi |
|---|---|---|---|---|
| Perumahan | 0,724 | 0,723 ± 0,032 | 0,721 (terendah 0,660) | 0,510 |
| Rumah sakit | 0,881 | 0,881 ± 0,013 | 0,880 (terendah 0,856) | 0,646 |
| Pusat belanja | 0,892 | 0,892 ± 0,015 | 0,892 (terendah 0,844) | 0,674 |
| Tempat hiburan | 0,938 | 0,937 ± 0,008 | 0,938 (terendah 0,922) | 0,742 |

R² pada data uji hampir sama dengan data latih. Model hanya punya lima bobot untuk
1.489 titik, sehingga sulit mengalami overfitting.

## Batasan

- R² mengukur kecocokan skor terhadap proksi `ln(1 + penduduk 5 km / (fasilitas sejenis 5 km + 1))`.
  Angka ini bukan bukti bahwa lokasi bernilai tinggi benar-benar berhasil secara bisnis. Untuk itu
  dibutuhkan data penjualan atau okupansi.
- Sebagian R² bersifat mekanis karena penduduk ada di target dan di dimensi demografi.
  Tanpa dimensi itu R² uji turun ke kisaran 0,51 sampai 0,74.
- Pembagian per wilayah belum menghilangkan korelasi antartitik yang berdekatan di dalam satu
  wilayah, jadi hasil ini belum sepenuhnya independen.
