import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AccessScopeContext } from '../controllers/useAccess'
import type { Evaluation, EvaluationPosition } from '../models/evaluation'
import type { Project } from '../models/project'
import { ProjectEvaluationTab } from '../views/project/ProjectEvaluationTab'
import { renderWithProviders } from './render'

const TODAY = '2026-12-28T00:00:00Z'
const PROJECT = { id: 'p-1', code: 'PRJ-1', name: 'Proyek Uji', status: 'ongoing' } as Project
const CURRENT: EvaluationPosition = {
  date: TODAY, plannedProgress: 70, actualProgress: 62, budget: 1_000_000, realized: 450_000, absorption: 45,
}
const PAST: Evaluation = {
  ...CURRENT, id: 'e-1', date: '2026-11-30T00:00:00Z', actualProgress: 40, plannedProgress: 45.5, absorption: 30,
  findings: 'Struktur terlambat', followUp: 'Tambah regu',
}

function stubServer(items: Evaluation[], current = CURRENT) {
  const calls: { method: string; url: string; body: unknown }[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    calls.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    if (url.endsWith('/final-report')) {
      return new Response('%PDF-1.4', { headers: { 'Content-Disposition': 'attachment; filename=laporan-akhir.pdf' } })
    }
    const data = method === 'GET' ? { current, items } : { ...PAST, id: 'e-2' }
    return new Response(JSON.stringify({ data }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }))
  return calls
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('evaluasi proyek', () => {
  it('membandingkan posisi sekarang dengan rencana dan menampilkan monev lama', async () => {
    stubServer([PAST])
    renderWithProviders(<ProjectEvaluationTab project={PROJECT} />)

    expect(await screen.findByText('8 poin di belakang rencana')).toBeInTheDocument()
    expect(screen.getByText('45% anggaran terpakai')).toBeInTheDocument()
    expect(screen.getByText('rencana 45,5%')).toBeInTheDocument()
    expect(screen.getByText('Struktur terlambat')).toBeInTheDocument()
  })

  it('mengirim temuan dan tindak lanjut tanpa angka dari peramban', async () => {
    const calls = stubServer([PAST])
    renderWithProviders(<ProjectEvaluationTab project={PROJECT} />)

    await userEvent.click(await screen.findByRole('button', { name: 'Catat monev' }))
    await userEvent.type(screen.getByLabelText('Temuan'), 'Material datang tepat waktu')
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }))

    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true))
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({ findings: 'Material datang tepat waktu', followUp: '' })
  })

  it('tidak menawarkan catatan kedua di hari yang sama, tetapi catatannya bisa diubah', async () => {
    const calls = stubServer([{ ...PAST, date: TODAY }])
    renderWithProviders(<ProjectEvaluationTab project={PROJECT} />)

    await userEvent.click(await screen.findByRole('button', { name: 'Ubah' }))
    expect(screen.queryByRole('button', { name: 'Catat monev' })).not.toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText('Temuan'))
    await userEvent.type(screen.getByLabelText('Temuan'), 'Sudah dikejar')
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    await waitFor(() => expect(calls.find((call) => call.method === 'PUT')?.body).toEqual({ findings: 'Sudah dikejar', followUp: 'Tambah regu' }))
  })

  it('proyek selesai dan peran baca saja tidak bisa menulis', async () => {
    stubServer([PAST])
    const first = renderWithProviders(<ProjectEvaluationTab project={{ ...PROJECT, status: 'completed' }} />)
    expect(await screen.findByText('Struktur terlambat')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Catat monev' })).not.toBeInTheDocument()
    expect(screen.queryByText(/masih sementara/)).not.toBeInTheDocument()
    first.unmount()

    renderWithProviders(
      <AccessScopeContext.Provider value="projects">
        <ProjectEvaluationTab project={PROJECT} />
      </AccessScopeContext.Provider>,
    )
    expect(await screen.findByText('Struktur terlambat')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hapus' })).not.toBeInTheDocument()
  })

  it('mengunduh laporan dengan nama berkas dari server', async () => {
    stubServer([])
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined }))
    let name = ''
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download
    })
    renderWithProviders(<ProjectEvaluationTab project={PROJECT} />)

    await userEvent.click(await screen.findByRole('button', { name: 'Unduh PDF' }))
    await waitFor(() => expect(name).toBe('laporan-akhir.pdf'))
  })
})
