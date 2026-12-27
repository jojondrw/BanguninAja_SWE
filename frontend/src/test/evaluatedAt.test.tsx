import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { daysAgo } from '../shared/format'
import { EvaluatedAt } from '../views/location/EvaluatedAt'

describe('tanggal evaluasi lokasi', () => {
  it('menghitung umur menurut tanggal kalender, bukan 24 jam', () => {
    const now = new Date(2026, 11, 28, 1, 0)
    expect(daysAgo(new Date(2026, 11, 28, 0, 30).toISOString(), now)).toBe('hari ini')
    expect(daysAgo(new Date(2026, 11, 27, 23, 30).toISOString(), now)).toBe('1 hari lalu')
    expect(daysAgo(new Date(2026, 11, 21, 9, 0).toISOString(), now)).toBe('7 hari lalu')
  })

  it('menampilkan tahun tiap sumber dan jujur kalau tahunnya tidak tercatat', async () => {
    render(<EvaluatedAt at="2026-12-21T05:00:00Z" isSimulated={false} />)

    expect(screen.getByText(/Dievaluasi 21 Des 2026/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Tahun data' }))
    expect(await screen.findByText('WorldPop')).toBeInTheDocument()
    expect(screen.getByText('2020')).toBeInTheDocument()
    expect(screen.getAllByText('Tahun tidak tercatat')).toHaveLength(2)
  })

  it('skor simulasi tidak mengaku memakai sumber data', () => {
    render(<EvaluatedAt at="2026-12-21T05:00:00Z" isSimulated />)
    expect(screen.queryByRole('button', { name: 'Tahun data' })).not.toBeInTheDocument()
  })
})
