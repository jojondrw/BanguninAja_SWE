import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { type LowStockMaterial, type Stock, type Warehouse, planSendStock } from '../models/inventory'
import { LowStockCard } from '../views/inventory/LowStockCard'
import { renderWithProviders } from './render'

const TIME = '2026-12-28T00:00:00Z'
const BASE = { unitOfMeasureId: 'u', unitOfMeasureCode: 'sak', minimumStock: 400 }
const CEMENT: LowStockMaterial = {
  ...BASE, materialId: 'a', code: 'SMN', name: 'Semen', totalQuantity: 130, projectId: 'p', projectName: 'Sekolah Depok', stocked: true,
}
const LOW: LowStockMaterial[] = [
  CEMENT,
  { ...BASE, materialId: 'b', code: 'CAT', name: 'Cat tembok', totalQuantity: 60, projectId: null, projectName: '', stocked: true },
  { ...BASE, materialId: 'c', code: 'PSR', name: 'Pasir', totalQuantity: 0, projectId: null, projectName: '', stocked: false },
]

function warehouse(id: string, name: string, projectId: string | null): Warehouse {
  return { id, code: id, name, projectId, createdAt: TIME, updatedAt: TIME }
}

function stock(warehouseId: string, warehouseName: string, quantity: number): Stock {
  return {
    id: warehouseId, materialId: 'a', materialCode: 'SMN', materialName: 'Semen', unitOfMeasureCode: 'sak',
    warehouseId, warehouseCode: warehouseId, warehouseName, quantity, updatedAt: TIME,
  }
}

const CENTRAL = warehouse('w1', 'Gudang Pusat', null)
const DEPOK = warehouse('w2', 'Gudang Depok', 'p')
const OTHER = warehouse('w3', 'Gudang Griya', 'q')
const STOCKS = [stock('w1', 'Gudang Pusat', 900), stock('w2', 'Gudang Depok', 130), stock('w3', 'Gudang Griya', 5000)]

function page(items: unknown[]) {
  return { items, page: 1, pageSize: 10, totalItems: items.length, totalPages: 1 }
}

function stubServer() {
  const sent: Record<string, unknown>[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    let data: unknown = page(LOW)
    if (init?.method === 'POST') {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>
      sent.push(body)
      data = { id: 'm', ...body, createdAt: TIME }
    } else if (url.includes('/stocks')) {
      data = page(STOCKS)
    } else if (url.includes('/warehouses')) {
      data = page(url.includes('projectId=p') ? [DEPOK] : [CENTRAL, DEPOK, OTHER])
    }
    return new Response(JSON.stringify({ data }), { headers: { 'Content-Type': 'application/json' } })
  }))
  return sent
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('stok menipis', () => {
  it('mengelompokkan per proyek dan hanya menawarkan kiriman ke proyek', async () => {
    stubServer()
    renderWithProviders(<LowStockCard today="2026-12-28" />)

    const project = await screen.findByRole('region', { name: 'Sekolah Depok' })
    expect(within(project).getByText('Kurang 270 sak')).toBeInTheDocument()
    expect(within(project).getByText('130 dari 400 sak')).toBeInTheDocument()
    expect(within(project).queryByText('Cat tembok')).not.toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Gudang pusat' })).getByText('Cat tembok')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Belum ada stok' })).getByText('Pasir')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Kirim/ })).toHaveLength(1)
  })

  it('mengirim kekurangan dari gudang pusat lalu bisa dibatalkan', async () => {
    const sent = stubServer()
    renderWithProviders(<LowStockCard today="2026-12-28" />)

    await userEvent.click(await screen.findByRole('button', { name: 'Kirim Semen ke Sekolah Depok' }))
    expect(await screen.findByLabelText('Jumlah (sak)')).toHaveValue(270)
    await userEvent.click(screen.getByRole('button', { name: 'Kirim' }))

    expect(await screen.findByText('270 sak Semen terkirim ke Sekolah Depok.')).toBeInTheDocument()
    expect(sent[0]).toMatchObject({ type: 'transfer', materialId: 'a', quantity: 270, sourceWarehouseId: 'w1', targetWarehouseId: 'w2' })

    await userEvent.click(screen.getByRole('button', { name: 'Batalkan kiriman' }))
    await waitFor(() => expect(sent).toHaveLength(2))
    expect(sent[1]).toMatchObject({ type: 'transfer', quantity: 270, sourceWarehouseId: 'w2', targetWarehouseId: 'w1' })
    await waitFor(() => expect(screen.queryByText(/terkirim ke/)).not.toBeInTheDocument())
  })

  it('tidak mengambil stok proyek lain dan tidak melebihi stok gudang pusat', () => {
    const all = [CENTRAL, DEPOK, OTHER]
    expect(planSendStock(CEMENT, STOCKS, all, [DEPOK])).toMatchObject({ targetWarehouseId: 'w2', quantity: 270, sources: [{ warehouseId: 'w1' }] })
    expect(planSendStock(CEMENT, [stock('w1', 'Gudang Pusat', 50), STOCKS[1]], all, [DEPOK])?.quantity).toBe(50)
    expect(planSendStock(CEMENT, [STOCKS[1], STOCKS[2]], all, [DEPOK])).toBeNull()
  })
})
