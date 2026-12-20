# Jadwal, WBS, dan Pembagian Kerja

Rencana diambil dari rencana tim tanggal 21 September. Realisasi diambil dari
tanggal commit di repositori ini. Model prosesnya dijelaskan di [model SDLC](sdlc.md).

## 1. Gantt rencana dan realisasi

```mermaid
gantt
    title Rencana dan realisasi BanguninAja
    dateFormat YYYY-MM-DD
    axisFormat %d %b
    tickInterval 1week

    section Rencana 21 Sep
    Kickoff dan sinkron tim          :milestone, r0, 2026-09-21, 0d
    Pembekuan kontrak API            :milestone, r1, 2026-09-22, 0d
    Pengerjaan vertikal per orang    :r2, 2026-09-21, 2026-09-26
    Integrasi                        :r3, 2026-09-26, 1d
    Semua tugas selesai              :milestone, r4, 2026-09-27, 0d

    section Realisasi
    Sprint 0 eksplorasi data         :done, a0, 2026-09-07, 2026-09-14
    Sprint 1 fondasi                 :done, a1, 2026-09-14, 2026-09-28
    Sprint 2 MVP lengkap             :done, a2, 2026-09-28, 2026-10-05
    MVP terintegrasi                 :milestone, a3, 2026-10-03, 0d
    Sprint 3 peran, mutu, domain     :done, a5, 2026-10-12, 2026-10-19
    Sprint 4 penyelesaian dan serah terima :done, a6, 2026-12-17, 2026-12-21

    section Dokumentasi dan mutu
    Requirements dan aturan          :done, d1, 2026-09-18, 2026-10-18
    CI di setiap PR                  :milestone, d2, 2026-10-02, 0d
    UML dan ERD                      :done, d3, 2026-10-16, 1d
    Pengujian empat level            :done, d4, 2026-10-16, 2026-10-18
    Uji pengguna, validasi bobot, proteksi main :done, d5, 2026-12-17, 2026-12-21
```

### Selisih rencana dan realisasi

| Hal | Rencana | Realisasi | Selisih |
|---|---|---|---|
| Aplikasi terintegrasi dan bisa didemokan | 27 September | 3 Oktober | 6 hari terlambat |
| Cakupan MVP | Tiga tab: Ringkasan, Analisis Lokasi, Keuangan | Semua modul ERP, termasuk Penjualan, Pengadaan, Inventaris, dan SDM yang semula P2 | Cakupan lebih luas dari rencana |
| Pembagian kerja | Lima vertikal paralel, satu orang satu fitur | Setiap anggota memegang 10 sampai 11 paket kerja yang tersebar di backend, frontend, pengujian, dan dokumentasi | Integrasi antarmodul baru terlihat di akhir sprint 2 |
| Pekerjaan setelah sprint 3 | Tidak direncanakan | 17 sampai 20 Desember: dokumen pengujian, persetujuan acceptance, validasi bobot pada data uji, uji pengguna, retrospektif sprint, dan ruleset `main` | Penutupan proyek dikerjakan dalam empat hari, setelah jeda panjang |
| Hari tanpa commit | Tidak direncanakan | 28 September sampai 1 Oktober, dan 4 sampai 14 Oktober | Dua jeda, pekerjaan berlanjut dalam beberapa hari yang padat |

## 2. Work Breakdown Structure

| Kode | Paket kerja | Status | Rujukan |
|---|---|---|---|
| **1** | **Data dan analisis lokasi** | | |
| 1.1 | Pengumpulan data nasional: BPS, InaRISK, ZNT, RDTR, Pusiknas, OSM | Selesai | Repositori data, 7 sampai 13 September |
| 1.2 | Layanan penilaian lokasi (Python, lima dimensi, bobot per profil bangunan) | Selesai | Riwayat commit |
| 1.3 | Evaluasi lokasi, regulasi, dan berita | Selesai | Riwayat commit |
| 1.4 | Peta, lapisan data, perbandingan, laporan PDF | Selesai | Riwayat commit |
| **2** | **ERP proyek** | | |
| 2.1 | Proyek: tahap, RAB, izin, tim, progres berbobot, kurva S, laporan harian | Selesai | Riwayat commit |
| 2.2 | Kontrak kontraktor: termin, retensi, adendum | Selesai | Riwayat commit |
| 2.3 | Keuangan: anggaran, kas, jurnal, buku besar | Selesai | Riwayat commit |
| 2.4 | Tagihan: faktur, piutang, hutang, pembayaran, on-chain | Selesai | Riwayat commit |
| 2.5 | Penjualan: prospek, unit, kontrak, cicilan | Selesai | Riwayat commit |
| 2.6 | Pengadaan, inventaris, aset, dan alat | Selesai | Riwayat commit |
| 2.7 | SDM: karyawan, absensi, penggajian | Selesai | Riwayat commit |
| 2.8 | Laporan PDF, XLSX, CSV | Selesai | Riwayat commit |
| **3** | **Platform** | | |
| 3.1 | Auth, sesi, dan hak akses 7 peran | Selesai | Riwayat commit |
| 3.2 | Data master | Selesai | Riwayat commit |
| 3.3 | Docker, CI, demo online, pemeriksaan kerentanan | Selesai | Riwayat commit |
| **4** | **Dokumentasi dan mutu** | | |
| 4.1 | Requirements | Berjalan terus | [requirements](../requirements) |
| 4.2 | Desain UML dan ERD | Selesai | Riwayat commit |
| 4.3 | Pengujian unit, integration, system, acceptance | Selesai, 17 dari 17 skenario acceptance lulus (AT-13 dibayar di Sepolia 18 Oktober) | Riwayat commit |
| 4.4 | Risiko, keamanan, etika | Selesai | Riwayat commit |
| 4.5 | Proses SDLC dan jadwal | Dokumen ini | |
| **5** | **Presentasi akhir** | Berjalan | Riwayat commit |

## 3. Peran dan tanggung jawab

Pembagian kerja per anggota mengikuti paket kerja di WBS. Derick juga berperan
sebagai pemilik produk.

| Anggota | GitHub | Pekerjaan |
|---|---|---|
| Frederick Allensius (Derick) | `frederick-allensius` | Inisialisasi proyek, Autentikasi, Evaluasi lokasi backend, Inventaris backend, Aset backend, Berita sekitar, Halaman Tagihan, Halaman SDM, Desain UML dan ERD, Laporan pengujian, Deployment produksi lengkap |
| Nathanael Moses (Moses) | `nathanaelmosesES` | Docker pengembangan, Migrasi dan seed, Requirements, Penjualan backend, SDLC dan jadwal, Halaman Ringkasan, Halaman Penjualan, Halaman Pengadaan, Pembayaran on-chain, EvidenceRegistry |
| Jonathan Andrew Saleh (Jonathan) | `jojondrw` | Kerangka frontend, Dockerfile produksi backend, Halaman akun, Pengadaan backend, SDM backend, Regulasi zonasi, CI, Halaman Inventaris, Unit test frontend, Bukti upah minimum, Perbaikan dropdown dan layar macet |
| Frederick Clarence (Erik) | `erik580` | Landing page, Master data backend, Proyek backend, Tagihan backend, Unit test backend, Halaman Proyek, Halaman Keuangan, Data demo, Integration test, Pembayaran QRIS |
| Anthony Tio Sebastian Budiarto (Ian) | `AnthonyBudiarto` | Kerangka backend, Hak akses, Lokasi tersimpan, Keuangan backend, Laporan backend, Halaman Analisis Lokasi, Layanan scoring, Halaman Master data dan Laporan, Analisis risiko dan keamanan, System test |

Sisa pekerjaan dilacak di tabel bagian 5 `PROJECT_HANDOFF.md`. Setiap anggota mengerjakan bagiannya lewat
branch dan PR, lalu PR dibuka untuk ditinjau anggota lain.

| Anggota | Isi |
|---|---|
| Ian | Hapus komentar di slice `site`, rapikan format `regulation/service.go` |
| Jonathan | Hapus komentar di `config.go` dan data seed |
| Erick | Hapus tiga ekspor frontend yang tidak terpakai |
| Moses | Test kasus tepi untuk API layanan penilaian |
| Semua | Ulang skenario acceptance dan isi kolom Disetujui |

## 4. Aktivitas per minggu

| Minggu | Commit |
|---|---|
| 7 sampai 13 September | Pengumpulan data nasional (di luar repositori aplikasi) |
| 14 September sampai 20 September | 6 |
| 21 September sampai 27 September | 9 |
| 28 September sampai 4 Oktober | 12 |
| 5 Oktober sampai 11 Oktober | 8 |
| 12 Oktober sampai 18 Oktober | 14 |
| 19 Oktober sampai 25 Oktober | 1 |
| 9 November sampai 15 November | 1 |
| 23 November sampai 29 November | 1 |
