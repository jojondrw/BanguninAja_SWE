import { Collapsible } from '@base-ui/react/collapsible'
import { ChevronDown } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import { useScopedCan } from '../../controllers/useAccess'
import { useBillingRecord, useDeleteBilling, usePayBilling } from '../../controllers/useBilling'
import {
  BILLING_KIND_NOUN,
  dueNote,
  paidPercent,
  type BillingKind,
  type BillingRecord,
  type BillingRecordOf,
} from '../../models/billing'
import { errorMessage } from '../../shared/errorMessage'
import { rupiah, shortDate } from '../../shared/format'
import { Card, LoadFailed, Loading } from '../components/Data'
import { BUTTON_BASE, Button, ErrorNote, SuccessNote } from '../components/Form'
import { FormPanel } from '../components/RecordControls'
import { Money, MoneyText } from '../components/Money'
import type { OnchainBillingKind } from '../../models/onchain'
import { StatusChip } from './BillingCells'
import { OnchainSection } from './OnchainPanel'
import { QrisSection } from './QrisPanel'
import { PaymentHistory, PaymentSection } from './BillingPayments'

// Hanya kolom isMain yang langsung tampil, sisanya di balik "Detail lain".
export interface DetailField {
  label: string
  value: ReactNode
  isMain?: boolean
}

interface EditControls {
  onSaved: () => void
  onCancel: () => void
}

const DANGER_BUTTON = 'bg-red-600 text-white shadow-button hover:bg-red-700 disabled:bg-red-600/55'

// Pembayaran on-chain hanya untuk sisi pelanggan: faktur ke pelanggan dan
// piutang. Utang dan faktur vendor tidak ditawari.
function isOnchainKind(kind: BillingKind): kind is OnchainBillingKind {
  return kind !== 'payables'
}

function isCustomerSide(record: BillingRecord): boolean {
  return !('partyType' in record) || record.partyType === 'customer'
}

function DeleteAction({ kind, record, label, onDeleted }: {
  kind: BillingKind
  record: BillingRecord
  label: string
  onDeleted: (message: string) => void
}) {
  const remove = useDeleteBilling(kind)
  const [isConfirming, setIsConfirming] = useState(false)
  const noun = BILLING_KIND_NOUN[kind]

  if (record.paidAmount > 0) {
    return <p className="text-xs text-slate-500">Tidak bisa dihapus karena sudah ada pembayaran.</p>
  }

  if (!isConfirming) {
    return (
      <Button variant="subtle" onClick={() => setIsConfirming(true)}>
        Hapus {noun}
      </Button>
    )
  }

  return (
    <span className="flex flex-col items-end gap-2">
      <span className="flex flex-wrap items-center justify-end gap-2">
        <span className="text-[13px] text-slate-700">Hapus {label} untuk selamanya?</span>
        <button
          type="button"
          disabled={remove.isPending}
          aria-busy={remove.isPending}
          onClick={() =>
            remove.mutate(record.id, {
              onSuccess: () => onDeleted(`Data ${label} sudah dihapus.`),
            })
          }
          className={`h-9 ${BUTTON_BASE} ${DANGER_BUTTON}`}
        >
          {remove.isPending ? 'Menghapus' : `Ya, hapus ${noun}`}
        </button>
        {remove.isPending ? null : (
          <Button variant="subtle" onClick={() => setIsConfirming(false)}>
            Batal
          </Button>
        )}
      </span>
      {remove.isError ? <ErrorNote message={errorMessage(remove.error)} /> : null}
    </span>
  )
}

function DetailList({ fields }: { fields: DetailField[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
      {fields.map((field) => (
        <div key={field.label} className="min-w-0">
          <dt className="text-xs font-medium text-slate-500">{field.label}</dt>
          <dd className="mt-0.5 text-sm break-words text-slate-900"><MoneyText>{field.value}</MoneyText></dd>
        </div>
      ))}
    </dl>
  )
}

function Balance({ record }: { record: BillingRecord }) {
  const isSettled = record.outstanding === 0
  const percent = paidPercent(record)
  return (
    <div>
      <p className="text-[13px] text-slate-500">{isSettled ? 'Sudah dibayar' : 'Sisa'}</p>
      <p className="mt-0.5 text-2xl font-semibold tracking-[-0.02em] text-slate-900 tabular-nums">
        <Money>{rupiah(isSettled ? record.amount : record.outstanding)}</Money>
      </p>
      {isSettled ? null : (
        <>
          <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-navy-700" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-1.5 text-[13px] text-slate-500">
            {percent}% terbayar dari <Money>{rupiah(record.amount)}</Money>
          </p>
        </>
      )}
    </div>
  )
}

// Rincian dibaca ulang dari GET /billing/<kind>/:id supaya status, sisa, dan
// keterlambatan selalu hasil hitungan server terbaru. linkedTo menyebut
// catatan pasangan (faktur atau piutang) yang ikut terbayar.
interface BillingDetailProps<K extends BillingKind> {
  kind: K
  id: string
  today: string
  heading: (record: BillingRecordOf[K]) => string
  fields: (record: BillingRecordOf[K]) => DetailField[]
  linkedTo?: (record: BillingRecordOf[K]) => string | null
  renderEdit: (record: BillingRecordOf[K], controls: EditControls) => ReactNode
  onDeleted: (message: string) => void
}

export function BillingDetail<K extends BillingKind>({ kind, id, today, heading, fields, linkedTo, renderEdit, onDeleted }: BillingDetailProps<K>) {
  const record = useBillingRecord(kind, id)
  const pay = usePayBilling(kind)
  const canWrite = useScopedCan('write')
  const [isEditing, setIsEditing] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const noun = BILLING_KIND_NOUN[kind]

  if (record.isPending) {
    return (
      <Card title={`Rincian ${noun}`}>
        <Loading />
      </Card>
    )
  }

  if (record.isError) {
    return (
      <Card title={`Rincian ${noun}`}>
        <LoadFailed onRetry={() => record.refetch()} />
      </Card>
    )
  }

  const data = record.data
  const title = heading(data)
  const note = dueNote(data, today)

  const allFields = fields(data)

  return (
    <Card title={title.charAt(0).toUpperCase() + title.slice(1)} action={<span className="mr-1.5"><StatusChip status={data.status} /></span>}>
      {notice ? (
        <div className="mb-4">
          <SuccessNote message={notice} />
        </div>
      ) : null}

      <Balance record={data} />

      <div className="mt-5">
        <DetailList
          fields={[
            ...allFields.filter((field) => field.isMain),
            {
              label: 'Jatuh tempo',
              value: (
                <>
                  {shortDate(data.dueDate)}
                  {note ? (
                    <span className={`block text-[13px] ${data.status === 'overdue' ? 'font-medium text-red-700' : 'text-amber-700'}`}>
                      {note}
                    </span>
                  ) : null}
                </>
              ),
            },
          ]}
        />
      </div>

      {canWrite ? (
        <PaymentSection record={data} today={today} linkedTo={linkedTo?.(data) ?? null} pay={pay} />
      ) : null}

      <PaymentHistory kind={kind} record={data} />

      {isOnchainKind(kind) && isCustomerSide(data) ? <QrisSection kind={kind} record={data} /> : null}

      {isOnchainKind(kind) && isCustomerSide(data) ? <OnchainSection kind={kind} record={data} /> : null}

      <Collapsible.Root className="mt-6 border-t border-slate-100 pt-2">
        <Collapsible.Trigger className="group flex h-11 w-full items-center justify-between rounded-lg text-sm font-medium text-slate-700 hover:text-slate-900">
          Detail lain
          <ChevronDown
            aria-hidden="true"
            className="size-4 text-slate-400 transition-transform group-data-[panel-open]:rotate-180"
            strokeWidth={1.8}
          />
        </Collapsible.Trigger>
        <Collapsible.Panel className="pt-2">
          <DetailList
            fields={[
              ...allFields.filter((field) => !field.isMain),
              { label: 'Dibuat', value: shortDate(data.createdAt) },
              { label: 'Terakhir diubah', value: shortDate(data.updatedAt) },
            ]}
          />
          {canWrite ? (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button
                variant="subtle"
                onClick={() => {
                  setIsEditing((open) => !open)
                  setNotice(null)
                }}
              >
                {isEditing ? 'Tutup formulir' : 'Ubah data'}
              </Button>
              <DeleteAction kind={kind} record={data} label={title} onDeleted={onDeleted} />
            </div>
          ) : null}
          {isEditing && canWrite ? (
            <div className="mt-4">
              <FormPanel>
                {renderEdit(data, {
                  onSaved: () => {
                    setIsEditing(false)
                    setNotice(`Perubahan ${title} disimpan.`)
                  },
                  onCancel: () => setIsEditing(false),
                })}
              </FormPanel>
            </div>
          ) : null}
        </Collapsible.Panel>
      </Collapsible.Root>
    </Card>
  )
}
