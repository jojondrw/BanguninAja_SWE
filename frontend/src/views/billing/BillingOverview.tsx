import { useBillingSummary } from '../../controllers/useBilling'
import { AGING_LABEL, type AgingBucket, type BalanceSummary, type BillingStatus } from '../../models/billing'
import { number, rupiahShort } from '../../shared/format'
import { Card, LoadFailed, Loading } from '../components/Data'
import { LinkButton } from '../components/LinkButton'
import { Money } from '../components/Money'

// Abu untuk yang belum jatuh tempo, merah makin gelap untuk yang makin lama telat.
const BUCKET_COLOR: Record<AgingBucket, string> = {
  current: 'bg-slate-300',
  days_30: 'bg-red-300',
  days_60: 'bg-red-400',
  days_90: 'bg-red-600',
  days_over_90: 'bg-red-800',
}

export interface BillingDrill {
  openReceivables: (status: BillingStatus | '') => void
  openPayables: (status: BillingStatus | '') => void
}

function AgingBar({ summary }: { summary: BalanceSummary }) {
  if (summary.outstanding === 0) {
    return null
  }
  return (
    <span aria-hidden="true" className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
      {summary.buckets.map((bucket) =>
        bucket.amount > 0 ? (
          <span
            key={bucket.bucket}
            className={`h-full ${BUCKET_COLOR[bucket.bucket]}`}
            style={{ width: `${(bucket.amount / summary.outstanding) * 100}%` }}
          />
        ) : null,
      )}
    </span>
  )
}

function BalanceCard({ title, partyLabel, summary, onOpen }: {
  title: string
  partyLabel: string
  summary: BalanceSummary
  onOpen: (status: BillingStatus | '') => void
}) {
  const buckets = summary.buckets.filter((bucket) => bucket.count > 0)
  return (
    <Card title={title} action={<LinkButton label={`Semua ${title.toLowerCase()}`} onClick={() => onOpen('')} />}>
      <div className="grid grid-cols-2 gap-6">
        <button type="button" onClick={() => onOpen('')} className="group text-left">
          <span className="block text-[13px] text-slate-500 group-hover:text-slate-900">Sisa</span>
          <span className="mt-0.5 block text-2xl font-semibold tracking-[-0.02em] text-slate-900">
            <Money>{rupiahShort(summary.outstanding)}</Money>
          </span>
        </button>
        <button type="button" onClick={() => onOpen('overdue')} className="group text-left">
          <span className="block text-[13px] text-slate-500 group-hover:text-slate-900">Terlambat</span>
          <span className={`mt-0.5 block text-2xl font-semibold tracking-[-0.02em] ${summary.overdue > 0 ? 'text-red-700' : 'text-slate-900'}`}>
            <Money>{rupiahShort(summary.overdue)}</Money>
          </span>
        </button>
      </div>

      <div className="mt-5 space-y-2">
        <AgingBar summary={summary} />
        <ul className="-mx-1.5 space-y-1">
          {buckets.map((bucket) => (
            <li key={bucket.bucket}>
              <button
                type="button"
                onClick={() => onOpen(bucket.bucket === 'current' ? '' : 'overdue')}
                className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[13px] hover:bg-slate-50"
              >
                <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${BUCKET_COLOR[bucket.bucket]}`} />
                <span className="min-w-0 flex-1 text-slate-700">{AGING_LABEL[bucket.bucket]}</span>
                <span className="text-xs text-slate-500 tabular-nums">{number(bucket.count)} tagihan</span>
                <span className="w-24 text-right text-slate-900 tabular-nums">
                  <Money>{rupiahShort(bucket.amount)}</Money>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {summary.largest.length > 0 ? (
        <div className="mt-5">
          <p className="mb-2 text-xs font-medium text-slate-500">{partyLabel} dengan sisa terbesar</p>
          <ul className="divide-y divide-slate-100">
            {summary.largest.map((party) => (
              <li key={party.name} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                <span className="min-w-0 truncate text-slate-900">{party.name}</span>
                <span className="shrink-0 text-slate-900 tabular-nums">
                  <Money>{rupiahShort(party.amount)}</Money>
                  <span className="ml-1.5 text-xs text-slate-500">{number(party.count)} tagihan</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  )
}

// Ringkasan tagihan: umur piutang dan utang beserta pihak terbesar. Klik angka
// terlambat atau umur membuka tabnya dengan saringan Terlambat.
export function BillingOverview({ drill }: { drill: BillingDrill }) {
  const summary = useBillingSummary()

  if (summary.isPending) {
    return <Loading />
  }
  if (summary.isError) {
    return <LoadFailed onRetry={() => summary.refetch()} />
  }
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <BalanceCard title="Piutang" partyLabel="Pelanggan" summary={summary.data.receivables} onOpen={drill.openReceivables} />
      <BalanceCard title="Utang" partyLabel="Vendor" summary={summary.data.payables} onOpen={drill.openPayables} />
    </div>
  )
}
