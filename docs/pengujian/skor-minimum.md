# Dasar skor minimum lokasi

Dokumen ini menjelaskan dari mana batas skor di halaman Analisis Lokasi dan laporan PDF berasal.
Angkanya dihitung dengan `scoring/score_bands.py` (jalankan `python score_bands.py` dari folder
`scoring`). Skrip hanya membaca `model/training_points.csv` dan `model/model.json`.

## Aturan

| Batas | Arti |
|---|---|
| Skor di bawah 35 | Rendah |
| Skor 35 sampai 49 | Di bawah minimum |
| Skor 50 sampai 64 | Cukup |
| Skor 65 ke atas | Tinggi |
| Skor Fisik & Lingkungan di bawah 34 | Perlu kajian risiko fisik, walaupun skor keseluruhan 50 ke atas |

Skor simulasi dan titik di luar cakupan data tidak diberi kesimpulan.

## Dasar angka

Hasil pada 1.489 titik sampel di seluruh Indonesia:

| Profil | Median | < 35 | 35–49 | 50–64 | ≥ 65 | Lolos skor, fisik < 34 | Lolos skor, ada penanda risiko tinggi |
|---|---|---|---|---|---|---|---|
| Perumahan | 51 | 25% | 22% | 25% | 27% | 14% | 68% |
| Rumah sakit | 52 | 20% | 26% | 33% | 21% | 14% | 67% |
| Pusat belanja | 51 | 20% | 27% | 31% | 22% | 14% | 67% |
| Tempat hiburan | 51 | 25% | 24% | 24% | 27% | 14% | 67% |

- **Minimum 50** adalah pembulatan median. Lokasi yang lolos kira-kira setara atau lebih baik dari
  separuh titik sampel.
- **Batas 35 dan 65** kira-kira memisahkan seperempat terbawah dan seperempat teratas.
- **Batas fisik 34** berarti kira-kira sepertiga skala terbawah pada dimensi Fisik & Lingkungan. Angka
  ini sudah dipakai aplikasi untuk menandai risiko fisik tinggi.
- **Penanda risiko tinggi tidak dijadikan syarat** karena muncul di sekitar 67% titik yang lolos skor.
  Syarat itu tidak membedakan lokasi. Penandanya tetap ditampilkan terpisah.

## Batasan

- Batas ini bersifat relatif terhadap titik sampel, bukan bukti bahwa lokasi akan berhasil secara
  bisnis. Lihat juga [validasi bobot](validasi-bobot.md).
- Bobot demografi paling besar (43% sampai 53%), jadi skor cenderung lebih tinggi di daerah padat.
- Batas perlu dihitung ulang setiap kali model dilatih ulang.
