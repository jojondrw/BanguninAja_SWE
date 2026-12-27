import { Popover } from '@base-ui/react/popover'
import { type FormEvent, useState } from 'react'

import { useRecordStockMovement, useStocks, useWarehouses } from '../../controllers/useInventory'
import {
  type LowStockMaterial,
  type MovementFormValues,
  type SendStockPlan,
  emptyMovementForm,
  planSendStock,
} from '../../models/inventory'
import { errorMessage } from '../../shared/errorMessage'
import { Button, ErrorNote, Field } from '../components/Form'
import { SelectMenu } from '../components/SelectMenu'
import { quantityText, unitText } from './inventoryShared'

const LOOKUP_SIZE = 100

interface SendStockProps {
  row: LowStockMaterial
  today: string
  onSent: (movement: MovementFormValues) => void
}

export function SendStock({ row, today, onSent }: SendStockProps) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger
        aria-label={`Kirim ${row.name} ke ${row.projectName}`}
        className="h-8 shrink-0 rounded-lg px-3 text-[13px] font-medium text-navy-700 shadow-hairline transition-colors hover:bg-slate-50 data-[popup-open]:bg-slate-100 pointer-coarse:h-11"
      >
        Kirim stok
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={6} collisionPadding={12} className="z-40 outline-none">
          <Popover.Popup className="w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white p-4 shadow-panel transition-opacity duration-150 outline-none data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            <Popover.Title className="text-sm font-semibold text-slate-900">{row.name}</Popover.Title>
            <Popover.Description className="mt-0.5 mb-4 text-xs text-slate-500">ke {row.projectName}</Popover.Description>
            <SendStockBody
              row={row}
              today={today}
              onSent={(movement) => {
                setIsOpen(false)
                onSent(movement)
              }}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

function SendStockBody({ row, today, onSent }: SendStockProps) {
  const stocks = useStocks({ materialId: row.materialId, page: 1, pageSize: LOOKUP_SIZE })
  const warehouses = useWarehouses({ page: 1, pageSize: LOOKUP_SIZE })
  const targets = useWarehouses({ projectId: row.projectId ?? undefined, page: 1, pageSize: LOOKUP_SIZE })

  if (stocks.isError || warehouses.isError || targets.isError) {
    return <ErrorNote message="Gagal mengambil data gudang." />
  }
  if (!stocks.data || !warehouses.data || !targets.data) {
    return <p role="status" className="text-[13px] text-slate-500">Memuat stok gudang</p>
  }

  const plan = planSendStock(row, stocks.data.items, warehouses.data.items, targets.data.items)
  if (plan === null) {
    return <p className="text-[13px] text-slate-600">Gudang pusat tidak punya stoknya. Perlu dibeli lewat Pengadaan.</p>
  }
  return <SendStockForm row={row} plan={plan} today={today} onSent={onSent} />
}

function SendStockForm({ row, plan, today, onSent }: SendStockProps & { plan: SendStockPlan }) {
  const [sourceId, setSourceId] = useState(plan.sources[0].warehouseId)
  const [quantity, setQuantity] = useState(String(plan.quantity))
  const recordMovement = useRecordStockMovement()
  const source = plan.sources.find((item) => item.warehouseId === sourceId) ?? plan.sources[0]

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const movement: MovementFormValues = {
      ...emptyMovementForm(today),
      type: 'transfer',
      materialId: row.materialId,
      quantity,
      sourceWarehouseId: source.warehouseId,
      targetWarehouseId: plan.targetWarehouseId,
    }
    recordMovement.mutate(movement, { onSuccess: () => onSent(movement) })
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)] gap-3 [&_input]:min-w-0">
      <SelectMenu
        label="Dari"
        value={source.warehouseId}
        onChange={setSourceId}
        options={plan.sources.map((item) => ({
          value: item.warehouseId,
          label: `${item.warehouseName} (${quantityText(item.quantity, row.unitOfMeasureCode)})`,
        }))}
      />
      <Field
        id={`send-${row.materialId}-${row.projectId ?? ''}`}
        label={`Jumlah (${unitText(row.unitOfMeasureCode)})`}
        type="number"
        inputMode="decimal"
        min={0.01}
        max={source.quantity}
        step={0.01}
        required
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
      />
      <Button type="submit" isPending={recordMovement.isPending} pendingLabel="Mengirim">
        Kirim
      </Button>
      {recordMovement.isError ? <ErrorNote message={errorMessage(recordMovement.error)} /> : null}
    </form>
  )
}
