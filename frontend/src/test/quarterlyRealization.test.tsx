import { screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import type { QuarterRealization } from '../models/finance'
import type { Project } from '../models/project'
import { QuarterlyRealizationCard } from '../views/project/QuarterlyRealizationCard'
import { renderWithProviders } from './render'

const ROWS: QuarterRealization[] = [
  { year: 2025, quarter: 4, received: 0, realized: 3_000_000, balance: -3_000_000, budgetShare: null, current: false },
  { year: 2026, quarter: 1, received: 9_000_000, realized: 2_000_000, balance: 4_000_000, budgetShare: 120, current: true },
]

afterEach(() => vi.unstubAllGlobals())

it('menampilkan kuartal terbaru di atas dan menandai yang masih berjalan', async () => {
  vi.stubGlobal('fetch', vi.fn(async () =>
    new Response(JSON.stringify({ data: ROWS }), { status: 200, headers: { 'Content-Type': 'application/json' } })))
  renderWithProviders(<QuarterlyRealizationCard project={{ id: 'p-1' } as Project} />)

  await screen.findByText('berjalan')
  const [, latest, oldest] = screen.getAllByRole('row')
  expect(latest).toHaveTextContent('Q1 2026')
  expect(within(latest).getByText('120%')).toBeInTheDocument()
  expect(oldest).toHaveTextContent('Q4 2025')
  expect(within(oldest).getByText('belum ada anggaran')).toBeInTheDocument()
})
