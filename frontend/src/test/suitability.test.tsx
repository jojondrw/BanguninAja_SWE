import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { Dimension } from '../models/location'
import { assessSuitability, dimensionBreakdown, scoreBand } from '../models/suitability'
import { RiskList } from '../views/location/RiskList'
import { ScoreGuide } from '../views/location/ScoreGuide'
import { DimensionBreakdown } from '../views/location/DimensionBreakdown'
import { SuitabilitySummary } from '../views/location/SuitabilityCard'

vi.mock('../controllers/useLocations', () => ({
  useDimensions: () => ({
    data: [{ id: 'd-1', code: 'pasar_kompetisi', name: 'Pasar & Kompetisi', description: '', sortOrder: 1 }],
  }),
  useProfileWeights: (id?: string) => ({ data: id ? [{ dimensionId: 'd-1', percent: 23 }] : undefined }),
}))

const base = { score: 70, physicalScore: 60, isSimulated: false, riskCodes: [] as string[] }

describe('scoreBand', () => {
  it.each([
    [34, 'low'],
    [35, 'below_minimum'],
    [49, 'below_minimum'],
    [50, 'adequate'],
    [64, 'adequate'],
    [65, 'high'],
  ])('skor %i masuk kategori %s', (score, band) => {
    expect(scoreBand(score)).toBe(band)
  })
})

describe('assessSuitability', () => {
  it.each([
    ['skor 49', { score: 49 }, 'below_minimum'],
    ['tepat di kedua batas', { score: 50, physicalScore: 34 }, 'meets_minimum'],
    ['skor tinggi di lahan rawan', { score: 80, physicalScore: 33 }, 'needs_study'],
    ['skor fisik tidak tercatat', { physicalScore: null }, 'needs_study'],
    ['skor simulasi', { isSimulated: true }, 'unassessable'],
    ['di luar cakupan data', { riskCodes: ['di_luar_cakupan_data'] }, 'unassessable'],
  ])('%s', (_, overrides, verdict) => {
    expect(assessSuitability({ ...base, ...overrides }).verdict).toBe(verdict)
  })
})

describe('tampilan skor', () => {
  it('menyebut berapa poin yang kurang dari minimum', () => {
    render(<SuitabilitySummary {...base} score={49} />)

    expect(screen.getByText('Belum memenuhi skor minimum')).toBeInTheDocument()
    expect(screen.getByText(/Kurang 1 poin dari minimum 50/)).toBeInTheDocument()
  })

  it('menampilkan bobot, sumbangan, dan alasan tiap dimensi', async () => {
    const dimension: Dimension = {
      id: 'd-1', code: 'demografi_sosial', name: 'Demografi & Sosial', description: 'Jumlah penduduk di sekitar lokasi',
      sortOrder: 1, createdAt: '', updatedAt: '',
    }
    const rows = dimensionBreakdown([{ code: 'demografi_sosial', value: 80 }], [dimension], [{ dimensionId: 'd-1', percent: 53 }])
    render(<DimensionBreakdown rows={rows} />)

    expect(screen.getByText('bobot 53%')).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: /Demografi & Sosial/ }))
    expect(screen.getByText('Menyumbang 42,4 poin ke skor akhir.')).toBeInTheDocument()
    expect(screen.getByText('Jumlah penduduk di sekitar lokasi')).toBeInTheDocument()
  })

  it('tidak menebak bobot kalau profilnya tidak tercatat', () => {
    expect(dimensionBreakdown([{ code: 'x', value: 80 }], [], [])[0].contribution).toBeNull()
  })
})

describe('RiskList', () => {
  it('membedakan belum tercatat dari tidak ada risiko', () => {
    const { rerender } = render(<RiskList risks={null} />)
    expect(screen.getByText(/Belum tercatat/)).toBeInTheDocument()

    rerender(<RiskList risks={[]} />)
    expect(screen.getByText('Tidak ada risiko yang terdeteksi.')).toBeInTheDocument()
  })
})

describe('ScoreGuide', () => {
  const profile = (code: string, name: string) => ({ id: code, code, name, createdAt: '', updatedAt: '' })

  it('menampilkan bobot dan arti skor sesuai profil', async () => {
    const { rerender } = render(<ScoreGuide profile={profile('hospital', 'Rumah Sakit')} />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cara skor dihitung' }))
    expect(screen.getByText('23%')).toBeInTheDocument()
    expect(screen.getByText(/Pesaing sejenis lebih sedikit/)).toBeInTheDocument()

    rerender(<ScoreGuide profile={profile('housing', 'Perumahan')} />)
    expect(screen.getByText('Lebih banyak fasilitas harian di sekitar')).toBeInTheDocument()
  })

  it('meminta memilih profil sebelum bobot tersedia', async () => {
    render(<ScoreGuide profile={undefined} />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cara skor dihitung' }))
    expect(screen.getByText(/Pilih profil bangunan untuk melihat bobotnya/)).toBeInTheDocument()
  })
})
