import type { ProfileWeight } from './erpApi'
import type { Dimension } from './location'

// Batas sama dengan backend/internal/location/suitability.go. Dasar angkanya
// ada di docs/pengujian/skor-minimum.md.
export const MINIMUM_SCORE = 50
export const LOW_SCORE_BELOW = 35
export const HIGH_SCORE_FROM = 65
export const PHYSICAL_STUDY_BELOW = 34
const OUTSIDE_COVERAGE_CODE = 'di_luar_cakupan_data'

export type ScoreBand = 'low' | 'below_minimum' | 'adequate' | 'high'
export type Verdict = 'meets_minimum' | 'needs_study' | 'below_minimum' | 'unassessable'

export const SCORE_BAND_LABEL: Record<ScoreBand, string> = {
  low: 'Rendah',
  below_minimum: 'Di bawah minimum',
  adequate: 'Cukup',
  high: 'Tinggi',
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  meets_minimum: 'Memenuhi skor minimum',
  needs_study: 'Perlu kajian risiko fisik',
  below_minimum: 'Belum memenuhi skor minimum',
  unassessable: 'Belum bisa disimpulkan',
}

export function scoreBand(score: number): ScoreBand {
  if (score < LOW_SCORE_BELOW) {
    return 'low'
  }
  if (score < MINIMUM_SCORE) {
    return 'below_minimum'
  }
  return score < HIGH_SCORE_FROM ? 'adequate' : 'high'
}

export interface SuitabilityInput {
  score: number
  physicalScore: number | null | undefined
  isSimulated: boolean
  riskCodes: string[]
}

export interface Suitability {
  verdict: Verdict
  reason: string
}

export function assessSuitability({ score, physicalScore, isSimulated, riskCodes }: SuitabilityInput): Suitability {
  if (isSimulated) {
    return { verdict: 'unassessable', reason: 'Skor ini simulasi, bukan hasil data.' }
  }
  if (riskCodes.includes(OUTSIDE_COVERAGE_CODE)) {
    return { verdict: 'unassessable', reason: 'Titik ini berada di luar cakupan data.' }
  }
  const band = SCORE_BAND_LABEL[scoreBand(score)].toLowerCase()
  if (score < MINIMUM_SCORE) {
    return {
      verdict: 'below_minimum',
      reason: `Kategori ${band}. Kurang ${MINIMUM_SCORE - score} poin dari minimum ${MINIMUM_SCORE}.`,
    }
  }
  if (physicalScore === null || physicalScore === undefined) {
    return { verdict: 'needs_study', reason: 'Skor Fisik & Lingkungan tidak tercatat.' }
  }
  if (physicalScore < PHYSICAL_STUDY_BELOW) {
    return {
      verdict: 'needs_study',
      reason: `Minimum ${MINIMUM_SCORE} tercapai, tetapi Fisik & Lingkungan hanya ${physicalScore} (batas ${PHYSICAL_STUDY_BELOW}).`,
    }
  }
  return {
    verdict: 'meets_minimum',
    reason: `Kategori ${band}. Minimum ${MINIMUM_SCORE} tercapai.`,
  }
}

const HIGH_SCORE_MEANING: Record<string, string> = {
  fisik_lingkungan: 'Lebih aman dari bencana, lahan lebih landai',
  infrastruktur: 'Dekat jalan, transit, dan fasilitas kesehatan',
  demografi_sosial: 'Lebih banyak penduduk di sekitar',
  pasar_kompetisi: 'Pesaing sejenis lebih sedikit, fasilitas sekitar lebih banyak',
  finansial_proyek: 'Harga tanah dan biaya bangun lebih murah',
}

// Profil perumahan tidak menghitung pesaing, hanya fasilitas harian.
export function highScoreMeaning(dimensionCode: string, profileCode?: string): string | undefined {
  if (dimensionCode === 'pasar_kompetisi' && profileCode === 'housing') {
    return 'Lebih banyak fasilitas harian di sekitar'
  }
  return HIGH_SCORE_MEANING[dimensionCode]
}

export interface ScoredDimension {
  code: string
  value: number
  explanation?: string
}

export interface DimensionBreakdownRow extends ScoredDimension {
  name: string
  indicator: string
  weight: number | null
  contribution: number | null
}

const PERCENT = 100

export function dimensionBreakdown(
  scores: ScoredDimension[],
  dimensions: Dimension[],
  weights: ProfileWeight[],
): DimensionBreakdownRow[] {
  return scores.map((score) => {
    const dimension = dimensions.find((item) => item.code === score.code)
    const weight = weights.find((item) => item.dimensionId === dimension?.id)?.percent ?? null
    return {
      ...score,
      name: dimension?.name ?? score.code.replace(/_/g, ' '),
      indicator: dimension?.description ?? '',
      weight,
      contribution: weight === null ? null : (weight * score.value) / PERCENT,
    }
  })
}
