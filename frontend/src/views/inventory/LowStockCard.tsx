import { Meter } from '@base-ui/react/meter'
import { useState } from 'react'

import { useScopedCan } from '../../controllers/useAccess'
import { useLowStockMaterials, useRecordStockMovement } from '../../controllers/useInventory'
import { type LowStockMaterial, type MovementFormValues, groupLowStock, reverseTransfer, shortage } from '../../models/inventory'
import { errorMessage } from '../../shared/errorMessage'
import { number } from '../../shared/format'
import { Card, Empty, LoadFailed, TableSkeleton } from '../components/Data'
import { ErrorNote } from '../components/Form'
import { Pager } from '../components/RecordControls'
import { SendStock } from './SendStock'
import { quantityText } from './inventoryShared'

interface Sent {
  row: LowStockMaterial
  movement: MovementFormValues
}

export function LowStockCard({ today }: { today: string }) {
  const [page, setPage] = useState(1)
  const [sent, setSent] = useState<Sent | null>(null)
  const canWrite = useScopedCan('write')
  const lowStock = useLowStockMaterials(page)
  const lastPage = Math.max(1, lowStock.data?.totalPages ?? page)

  if (page > lastPage) {
    setPage(lastPage)
  }

  return (
    <Card title="Stok menipis" description="Per proyek">
      {sent ? <SentNote key={`${sent.row.materialId}-${sent.movement.targetWarehouseId}`} sent={sent} onUndone={() => setSent(null)} /> : null}
      {lowStock.isPending ? <TableSkeleton /> : null}
      {lowStock.isError ? <LoadFailed onRetry={() => lowStock.refetch()} /> : null}
      {lowStock.data?.items.length === 0 ? <Empty message="Semua stok cukup." /> : null}
      {lowStock.data && lowStock.data.items.length > 0 ? (
        <>
          <div className="grid gap-x-10 gap-y-7 lg:grid-cols-2">
            {groupLowStock(lowStock.data.items).map((group) => (
              <section key={group.key} aria-label={group.place} className="min-w-0">
                <h3 className="text-[13px] font-semibold text-slate-900">{group.place}</h3>
                <ul className="mt-1 divide-y divide-slate-100">
                  {group.rows.map((row) => (
                    <li key={row.materialId} className="flex items-center gap-4 py-3">
                      <StockLevel row={row} />
                      {canWrite && row.projectId !== null ? (
                        <SendStock row={row} today={today} onSent={(movement) => setSent({ row, movement })} />
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <Pager
            page={lowStock.data.page}
            totalPages={lowStock.data.totalPages}
            totalItems={lowStock.data.totalItems}
            unit="stok menipis"
            onChange={setPage}
          />
        </>
      ) : null}
    </Card>
  )
}

function StockLevel({ row }: { row: LowStockMaterial }) {
  const minimum = quantityText(row.minimumStock, row.unitOfMeasureCode)
  return (
    <Meter.Root
      value={row.totalQuantity}
      max={row.minimumStock}
      getAriaValueText={() => `${number(row.totalQuantity)} dari minimum ${minimum}`}
      className="min-w-0 flex-1"
    >
      <Meter.Label className="block text-[13px] text-slate-700">{row.name}</Meter.Label>
      <Meter.Track className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <Meter.Indicator className="rounded-full bg-navy-600" />
      </Meter.Track>
      <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-slate-500 tabular-nums">
        <span>{`${number(row.totalQuantity)} dari ${minimum}`}</span>
        <span className="font-medium text-red-700">{`Kurang ${quantityText(shortage(row), row.unitOfMeasureCode)}`}</span>
      </div>
    </Meter.Root>
  )
}

function SentNote({ sent, onUndone }: { sent: Sent; onUndone: () => void }) {
  const undo = useRecordStockMovement()
  const quantity = quantityText(Number(sent.movement.quantity), sent.row.unitOfMeasureCode)
  return (
    <div className="mb-5 grid gap-2">
      <div className="flex items-center justify-between gap-3 rounded-xl bg-green-50 px-3.5 py-2.5 text-[13px] text-green-700">
        <p role="status">
          {quantity} {sent.row.name} terkirim ke {sent.row.projectName}.
        </p>
        <button
          type="button"
          disabled={undo.isPending}
          onClick={() => undo.mutate(reverseTransfer(sent.movement), { onSuccess: onUndone })}
          className="shrink-0 font-medium underline underline-offset-2 disabled:opacity-60"
        >
          Batalkan kiriman
        </button>
      </div>
      {undo.isError ? <ErrorNote message={errorMessage(undo.error)} /> : null}
    </div>
  )
}
