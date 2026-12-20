# Retrospektif sprint 2 dan 3

Catatan ini disusun dari riwayat commit, [jadwal](jadwal.md), [hasil pengujian](../pengujian/laporan-hasil.md),
dan [daftar risiko](../analisis/risiko-keamanan.md).

## Sprint 2: MVP lengkap (28 September sampai 5 Oktober 2026)

### Yang berjalan baik
- MVP terintegrasi pada 3 Oktober, dan cakupannya lebih luas dari rencana: semua modul ERP ikut selesai
  (penjualan, pengadaan, inventaris, aset, SDM, dan tagihan), padahal beberapa semula prioritas kedua.
- Halaman analisis lokasi dengan peta, berita sekitar lokasi, zonasi RDTR, serta laporan per modul dan ekspor
  PDF, XLSX, dan CSV selesai.
- GitHub Actions untuk pengecekan otomatis dipasang pada awal Oktober, sehingga perubahan yang merah lebih
  mudah ketahuan.

### Yang kurang
- Cakupan bertambah sementara tenggat tetap, dan integrasi masih terlambat 6 hari dari rencana awal.
- Pada 28 September sampai 1 Oktober tidak ada commit, lalu 12 commit fitur masuk dalam beberapa hari yang
  padat.
- Test otomatis tertinggal dari fitur: unit test backend baru masuk di akhir sprint, dan test integrasi serta
  system test baru dibuat di sprint berikutnya.

### Tindakan berikutnya
- Sprint 3 difokuskan pada mutu: pengujian empat level, CI penuh, dan dokumentasi.
- Fitur baru dibatasi dulu supaya pengujian dan perbaikan tidak terdesak.

## Sprint 3: peran, mutu, dan domain (12 sampai 19 Oktober 2026)

### Yang berjalan baik
- Pengujian empat level selesai pada 16 sampai 18 Oktober: unit, integrasi ke PostGIS, system test lewat API,
  dan skenario acceptance, lengkap dengan dokumen rencana dan hasilnya.
- Pengujian benar-benar menemukan cacat nyata sebelum sampai ke pengguna, dan semuanya diperbaiki serta diberi
  test.
- Fitur domain tambahan selesai: pembayaran QRIS, pembayaran tagihan on-chain di jaringan uji Sepolia dengan
  kontrak EvidenceRegistry, serta bukti upah tidak di bawah UMK tanpa membuka gaji.
- UML, ERD, analisis risiko, keamanan OWASP, dan data demo pengembang properti ikut selesai.

### Yang kurang
- Ada jeda tanpa commit pada 4 sampai 14 Oktober, sehingga pekerjaan sprint ini menumpuk di hari-hari
  terakhir.
- Cacat yang baru ditemukan di akhir: progres proyek dihitung rata-rata biasa, bukan berbobot, dan tanggal
  "hari ini" mundur sehari antara pukul 00.00 dan 07.00 WIB karena memakai zona waktu UTC.
- Evaluasi lokasi sempat tertahan sampai 10 detik karena menunggu Google News, dan skor cadangan sempat
  tersimpan tanpa tanda simulasi.
- Pada 15 Oktober demo online mati karena disk C penuh dan disk virtual Docker rusak.
- Cabang `main` belum diproteksi, jadi perubahan yang belum lulus test pada prinsipnya masih bisa masuk.

### Tindakan berikutnya
- Disk Docker dipindah ke drive dengan ruang lebih, dan ada skrip untuk menyalakan ulang semua layanan.
- Progres dihitung berbobot RAB, tanggal memakai zona waktu Asia/Jakarta, berita diambil paralel dengan batas
  2 detik dan cache, dan tanda simulasi dibawa sampai laporan PDF.
- Perlindungan `main` lewat aturan repositori ditambahkan di akhir proyek, dan retrospektif per sprint kini
  dicatat di dokumen ini.
