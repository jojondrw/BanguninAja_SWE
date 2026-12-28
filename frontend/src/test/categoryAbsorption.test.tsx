import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Project } from '../models/project'
import { emptyCashTransactionForm, toCashTransactionRequest } from '../models/finance'
import { absorptionNote, type CategoryAbsorption } from '../models/spending'
import { CategoryAbsorptionCard } from '../views/project/CategoryAbsorptionCard'
import { renderWithProviders } from './render'

const ROWS: CategoryAbsorption[] = [
  { category: 'consumable', planned: 1_000, realized: 600, absorption: 60 },
  { category: 'rental', planned: 200, realized: 250, absorption: 125 },
  { category: '', planned: 0, realized: 40, absorption: null },
]

afterEach(() => vi.unstubAllGlobals())

describe('serapan per kategori', () => {
  it('menunjukkan kategori yang tidak sejalan dengan progres', async () => {
    vi.stubGlobal('fetch', vi.fn(async () =>
      new Response(JSON.stringify({ data: ROWS }), { status: 200, headers: { 'Content-Type': 'application/json' } })))
    renderWithProviders(<CategoryAbsorptionCard project={{ id: 'p-1', progress: 46 } as Project} />)

    expect(await screen.findByText('Bahan habis pakai')).toBeInTheDocument()
    expect(screen.getByText('14 poin di atas progres')).toBeInTheDocument()
    expect(screen.getByText('125%')).toBeInTheDocument()
    expect(screen.getByText('melebihi RAB')).toBeInTheDocument()
    expect(screen.getByText('Belum dikategorikan')).toBeInTheDocument()
    expect(screen.getByText('tidak ada di RAB')).toBeInTheDocument()
  })

  it('membandingkan dengan progres tanpa menyebut aman atau tidak', () => {
    expect(absorptionNote(ROWS[0], 60)).toBe('sama dengan progres')
    expect(absorptionNote(ROWS[0], 80)).toBe('20 poin di bawah progres')
  })

  it('tidak mengirim kategori untuk kas masuk', () => {
    const form = { ...emptyCashTransactionForm(new Date()), category: 'rental' as const, amount: '10' }
    expect(toCashTransactionRequest(form, 'p-1').category).toBe('rental')
    expect(toCashTransactionRequest({ ...form, type: 'in' }, 'p-1').category).toBe('')
  })
})
