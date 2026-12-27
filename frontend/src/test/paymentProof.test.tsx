import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { usePayBilling } from '../controllers/useBilling'
import { AccessScopeContext } from '../controllers/useAccess'
import type { BillingPayment, Payable } from '../models/billing'
import { PAYMENT_PROOF_MAX_BYTES, paymentProofProblem } from '../models/paymentProof'
import { SidePanel } from '../views/components/SidePanel'
import { PaymentHistory, PaymentSection } from '../views/billing/BillingPayments'
import { renderWithProviders } from './render'

const TIME = '2026-12-28T00:00:00Z'
const PAYABLE = {
  id: 'u-1', vendorId: 'v', vendorName: 'CV Uji', projectId: null, projectName: null, purchaseOrderId: null, purchaseOrderNumber: null,
  reference: 'UTG-1', dueDate: TIME, amount: 1000, paidAmount: 400, outstanding: 600, status: 'not_due', daysOverdue: 0,
  lastPaidAt: TIME, createdAt: TIME, updatedAt: TIME,
} as Payable
const PAYMENT: BillingPayment = {
  id: 'b-1', invoiceId: null, invoiceNumber: null, receivableId: null, receivableReference: null, payableId: 'u-1', amount: 400,
  paidAt: TIME, method: 'transfer', reference: '', note: '', createdBy: null, createdByName: null, createdAt: TIME, proof: null,
}
const NOTE = new File(['%PDF-1.4'], 'nota.pdf', { type: 'application/pdf' })

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(status < 400 ? { data } : { error: data }), { status, headers: { 'Content-Type': 'application/json' } })
}

function stubServer({ payment = PAYMENT, proofStatus = 200 } = {}) {
  const calls: { method: string; url: string; body: unknown }[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    calls.push({ method, url, body: init?.body })
    if (method === 'PUT') {
      return reply(proofStatus < 400 ? { fileName: 'nota.pdf', contentType: 'application/pdf', uploadedAt: TIME } : { code: 'x', message: 'Gagal' }, proofStatus)
    }
    if (method === 'POST') {
      return reply({ ...PAYABLE, paidAmount: 1000, outstanding: 0, status: 'paid', paymentId: 'b-2' })
    }
    if (url.endsWith('/proof')) {
      return new Response('%PDF-1.4', { headers: { 'Content-Type': 'application/pdf' } })
    }
    return reply({ items: [payment], page: 1, pageSize: 5, totalItems: 1, totalPages: 1 })
  }))
  return calls
}

function Form() {
  return <PaymentSection record={PAYABLE} today="2026-12-28" linkedTo={null} pay={usePayBilling('payables')} />
}

async function payWithProof() {
  await userEvent.click(screen.getByRole('button', { name: 'Catat pembayaran' }))
  await userEvent.upload(screen.getByLabelText('Bukti bayar'), NOTE)
  expect(screen.getByText('nota.pdf')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Simpan' }))
  await userEvent.click(screen.getByRole('button', { name: 'Ya, catat' }))
}

beforeEach(() => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:bukti' }))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('bukti bayar', () => {
  it('menolak berkas yang bukan foto atau PDF dan yang terlalu besar', () => {
    expect(paymentProofProblem(NOTE)).toBeNull()
    expect(paymentProofProblem(new File(['x'], 'a.exe', { type: 'application/x-msdownload' }))).toMatch(/JPG, PNG, WebP, atau PDF/)
    expect(paymentProofProblem(new File([new Uint8Array(PAYMENT_PROOF_MAX_BYTES + 1)], 'a.png', { type: 'image/png' }))).toMatch(/5 MB/)
  })

  it('mengunggah bukti ke pembayaran yang baru dicatat', async () => {
    const calls = stubServer()
    renderWithProviders(<Form />)
    await payWithProof()

    expect(await screen.findByText('Pembayaran tercatat.')).toBeInTheDocument()
    const upload = calls.find((call) => call.method === 'PUT')
    expect(upload?.url).toContain('/billing/payments/b-2/proof')
    expect(((upload!.body as FormData).get('file') as File).name).toBe('nota.pdf')
  })

  it('tetap menyebut pembayaran tercatat kalau buktinya gagal diunggah', async () => {
    const calls = stubServer({ proofStatus: 500 })
    renderWithProviders(<Form />)
    await payWithProof()

    expect(await screen.findByText(/jangan catat ulang/)).toBeInTheDocument()
    expect(screen.getByText('Pembayaran tercatat.')).toBeInTheDocument()
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1)
  })

  it('bisa menyusulkan bukti dari riwayat', async () => {
    const calls = stubServer()
    renderWithProviders(<PaymentHistory kind="payables" record={PAYABLE} />)

    await userEvent.upload(await screen.findByLabelText('Unggah bukti'), NOTE)
    await waitFor(() => expect(calls.some((call) => call.method === 'PUT' && call.url.includes('/payments/b-1/proof'))).toBe(true))
  })

  it('membuka bukti PDF yang tersimpan', async () => {
    stubServer({ payment: { ...PAYMENT, proof: { fileName: 'nota.pdf', contentType: 'application/pdf', uploadedAt: TIME } } })
    renderWithProviders(<PaymentHistory kind="payables" record={PAYABLE} />)

    await userEvent.click(await screen.findByRole('button', { name: 'Lihat bukti' }))
    expect(await screen.findByRole('dialog', { name: 'nota.pdf' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Buka PDF' })).toHaveAttribute('href', 'blob:bukti')
  })

  it('peran yang hanya membaca tidak ditawari unggah', async () => {
    stubServer()
    renderWithProviders(
      <AccessScopeContext.Provider value="billing">
        <PaymentHistory kind="payables" record={PAYABLE} />
      </AccessScopeContext.Provider>,
    )

    expect(await screen.findByText('Tanpa bukti')).toBeInTheDocument()
    expect(screen.queryByLabelText('Unggah bukti')).not.toBeInTheDocument()
  })

  it('Escape menutup bukti dulu, panel rincian tetap terbuka', async () => {
    stubServer({ payment: { ...PAYMENT, proof: { fileName: 'nota.pdf', contentType: 'application/pdf', uploadedAt: TIME } } })
    const onClose = vi.fn()
    renderWithProviders(
      <SidePanel label="Rincian utang" onClose={onClose}>
        <PaymentHistory kind="payables" record={PAYABLE} />
      </SidePanel>,
    )

    await userEvent.click(await screen.findByRole('button', { name: 'Lihat bukti' }))
    await screen.findByRole('dialog', { name: 'nota.pdf' })
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'nota.pdf' })).not.toBeInTheDocument())
    expect(onClose).not.toHaveBeenCalled()
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('tagihan yang sudah lunas tidak menampilkan formulir', () => {
    stubServer()
    function Settled() {
      const record = { ...PAYABLE, paidAmount: 1000, outstanding: 0, status: 'paid' as const }
      return <PaymentSection record={record} today="2026-12-28" linkedTo={null} pay={usePayBilling('payables')} />
    }
    renderWithProviders(<Settled />)
    expect(screen.queryByRole('button', { name: 'Catat pembayaran' })).not.toBeInTheDocument()
  })

  it('bukti yang salah bisa diganti dari detail pembayaran', async () => {
    const calls = stubServer({ payment: { ...PAYMENT, proof: { fileName: 'salah.pdf', contentType: 'application/pdf', uploadedAt: TIME } } })
    renderWithProviders(<PaymentHistory kind="payables" record={PAYABLE} />)

    await userEvent.click(await screen.findByRole('button', { name: /Detail pembayaran/ }))
    await userEvent.upload(await screen.findByLabelText('Ganti bukti'), NOTE)
    await waitFor(() => expect(calls.some((call) => call.method === 'PUT')).toBe(true))
  })
})
