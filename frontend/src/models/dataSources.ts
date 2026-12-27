// Tahun data yang dipakai menghitung skor lokasi, mengikuti berkas sumber di
// scoring/build_bundle.py. Berkas InaRISK dan ZNT tidak mencatat tahunnya.
export interface DataSource {
  name: string
  provider: string
  asOf: string
}

const NOT_RECORDED = 'Tahun tidak tercatat'

export const SCORE_DATA_SOURCES: DataSource[] = [
  { name: 'Penduduk', provider: 'WorldPop', asOf: '2020' },
  { name: 'Biaya konstruksi', provider: 'IKK BPS', asOf: '2025' },
  { name: 'Jalan dan fasilitas', provider: 'OpenStreetMap', asOf: '2026' },
  { name: 'Kemiringan lahan', provider: 'Copernicus DEM', asOf: 'Diambil 2026' },
  { name: 'Bahaya bencana', provider: 'InaRISK BNPB', asOf: NOT_RECORDED },
  { name: 'Harga tanah', provider: 'ZNT ATR/BPN', asOf: NOT_RECORDED },
]
