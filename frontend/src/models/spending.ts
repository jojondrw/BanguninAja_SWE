// Kode mengikuti internal/shared/spending di backend. Kosong berarti belum dikategorikan.
export type SpendingCategory = '' | 'consumable' | 'labor' | 'rental' | 'subcontract' | 'other'

export const SPENDING_CATEGORY_LABEL: Record<SpendingCategory, string> = {
  consumable: 'Bahan habis pakai',
  labor: 'Upah tenaga kerja',
  rental: 'Sewa alat',
  subcontract: 'Subkontraktor',
  other: 'Lainnya',
  '': 'Belum dikategorikan',
}

export const SPENDING_CATEGORIES: SpendingCategory[] = ['consumable', 'labor', 'rental', 'subcontract', 'other']

export interface CategoryAbsorption {
  category: SpendingCategory
  planned: number
  realized: number
  absorption: number | null
}

// Uang yang keluar dibandingkan dengan pekerjaan yang sudah jadi. Tanpa batas
// "aman" karena belum ada angka patokan yang disepakati.
export function absorptionNote(row: CategoryAbsorption, progress: number): string {
  if (row.absorption === null) {
    return 'tidak ada di RAB'
  }
  if (row.realized > row.planned) {
    return 'melebihi RAB'
  }
  const gap = row.absorption - progress
  if (gap === 0) {
    return 'sama dengan progres'
  }
  return `${Math.abs(gap)} poin di ${gap > 0 ? 'atas' : 'bawah'} progres`
}
