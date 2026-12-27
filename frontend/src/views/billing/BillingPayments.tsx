import { Collapsible } from '@base-ui/react/collapsible'
import { ChevronDown } from 'lucide-react'
import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react'

import { useScopedCan } from '../../controllers/useAccess'
import { useBillingPayments, usePayBilling } from '../../controllers/useBilling'
import { useOnchainConfig } from '../../controllers/useOnchain'
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABEL,
  PAYMENT_NOTE_MAX_LENGTH,
  PAYMENT_REFERENCE_MAX_LENGTH,
  paymentFormOf,
  type BillingKind,
  type BillingPayment,
  type BillingRecord,
  type PaymentFormValues,
  type PaymentMethod,
} from '../../models/billing'
import { normalizeTxHash } from '../../models/onchain'
import { errorMessage } from '../../shared/errorMessage'
import { rupiah, shortDate } from '../../shared/format'
import { LoadFailed, Loading } from '../components/Data'
import { Button, ErrorNote, Field, SuccessNote } from '../components/Form'
import { Pager, SelectField } from '../components/RecordControls'
import { TxLink } from '../pay/PayParts'
import { Money } from '../components/Money'
import { ProofAction, ProofField, ReplaceProof } from './PaymentProof'

const HISTORY_PAGE_SIZE = 5
const DEFAULT_EXPLORER_URL = 'https://sepolia.etherscan.io'

// Faktur dan piutang yang tertaut berbagi baris pembayaran. Rincian faktur
// menyebut piutangnya, rincian piutang menyebut fakturnya.
function alsoRecordedIn(kind: BillingKind, payment: BillingPayment): string | null {
  if (kind === 'invoices' && payment.receivableReference) {
    return `Juga tercatat di piutang ${payment.receivableReference}`
  }
  if (kind === 'receivables' && payment.invoiceNumber) {
    return `Juga tercatat di faktur ${payment.invoiceNumber}`
  }
  return null
}

function PaymentItem({ kind, payment, explorerUrl }: { kind: BillingKind; payment: BillingPayment; explorerUrl: string }) {
  const linked = alsoRecordedIn(kind, payment)
  const canWrite = useScopedCan('write')
  // Referensi pembayaran on-chain adalah hash transaksi, jadi ditampilkan
  // sebagai tautan Etherscan, bukan teks 66 karakter.
  const txHash = payment.method === 'onchain' ? normalizeTxHash(payment.reference) : null
  const extras = [
    txHash ? { label: 'Transaksi', value: <TxLink url={`${explorerUrl}/tx/${txHash}`} hash={txHash} /> } : null,
    payment.reference && !txHash ? { label: 'Referensi', value: payment.reference } : null,
    payment.note ? { label: 'Catatan', value: payment.note } : null,
    payment.createdByName ? { label: 'Dicatat oleh', value: payment.createdByName } : null,
  ].filter((extra) => extra !== null)
  const canReplace = canWrite && payment.proof !== null
  const amount = rupiah(payment.amount)

  return (
    <Collapsible.Root render={<li />} className="py-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-900 tabular-nums"><Money>{amount}</Money></p>
          <p className="mt-0.5 text-[13px] text-slate-500">
            {shortDate(payment.paidAt)} · {PAYMENT_METHOD_LABEL[payment.method] ?? payment.method}
          </p>
        </div>
        {txHash ? null : <ProofAction paymentId={payment.id} proof={payment.proof} canWrite={canWrite} />}
        {extras.length > 0 || linked || canReplace ? (
          <Collapsible.Trigger
            aria-label={`Detail pembayaran ${amount}`}
            className="group grid size-9 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 pointer-coarse:size-11"
          >
            <ChevronDown
              aria-hidden="true"
              className="size-4 transition-transform group-data-[panel-open]:rotate-180"
              strokeWidth={1.8}
            />
          </Collapsible.Trigger>
        ) : null}
      </div>
      <Collapsible.Panel>
        <dl className="mt-2 space-y-1 text-[13px]">
          {extras.map((extra) => (
            <div key={extra.label} className="flex gap-3">
              <dt className="w-24 shrink-0 text-slate-500">{extra.label}</dt>
              <dd className="min-w-0 break-words text-slate-800">{extra.value}</dd>
            </div>
          ))}
        </dl>
        {linked ? <p className="mt-1 text-[13px] text-slate-500">{linked}</p> : null}
        {canReplace ? <ReplaceProof paymentId={payment.id} /> : null}
      </Collapsible.Panel>
    </Collapsible.Root>
  )
}

export function PaymentHistory({ kind, record }: { kind: BillingKind; record: BillingRecord }) {
  const [page, setPage] = useState(1)
  const payments = useBillingPayments(kind, record.id, page, HISTORY_PAGE_SIZE)
  const onchain = useOnchainConfig()
  const explorerUrl = onchain.data?.explorerUrl || DEFAULT_EXPLORER_URL

  return (
    <section className="mt-6 border-t border-slate-100 pt-5" aria-labelledby="billing-history-title">
      <h3 id="billing-history-title" className="text-sm font-semibold text-slate-900">
        Pembayaran
      </h3>

      {payments.isPending ? <Loading label="Mengambil riwayat pembayaran..." /> : null}
      {payments.isError ? <LoadFailed onRetry={() => payments.refetch()} /> : null}
      {payments.data ? (
        payments.data.items.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Belum ada pembayaran.</p>
        ) : (
          <>
            <ul className="mt-2 divide-y divide-slate-100">
              {payments.data.items.map((payment) => (
                <PaymentItem key={payment.id} kind={kind} payment={payment} explorerUrl={explorerUrl} />
              ))}
            </ul>
            {payments.data.totalPages > 1 ? (
              <Pager
                page={payments.data.page}
                totalPages={payments.data.totalPages}
                totalItems={payments.data.totalItems}
                unit="pembayaran"
                onChange={setPage}
              />
            ) : null}
          </>
        )
      ) : null}
    </section>
  )
}

type Change = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void

// Formulir baru muncul saat diminta, dan tidak ditawarkan kalau sudah lunas.
// Hasilnya ditampilkan di sini supaya tetap terbaca setelah formulir tertutup.
export function PaymentSection({ record, today, linkedTo, pay }: {
  record: BillingRecord
  today: string
  linkedTo: string | null
  pay: ReturnType<typeof usePayBilling>
}) {
  const [isOpen, setIsOpen] = useState(false)
  const isSettled = record.outstanding === 0

  if (isSettled && !pay.isSuccess) {
    return null
  }

  return (
    <div className="mt-5 space-y-3">
      {pay.isSuccess ? <SuccessNote message="Pembayaran tercatat." /> : null}
      {pay.data?.isProofMissing ? (
        <ErrorNote message="Buktinya gagal diunggah. Unggah lagi di daftar pembayaran, jangan catat ulang." />
      ) : null}
      {isSettled ? null : isOpen ? (
        <PaymentForm record={record} today={today} linkedTo={linkedTo} pay={pay} onClose={() => setIsOpen(false)} />
      ) : (
        <Button
          onClick={() => {
            pay.reset()
            setIsOpen(true)
          }}
        >
          Catat pembayaran
        </Button>
      )}
    </div>
  )
}

function PaymentForm({ record, today, linkedTo, pay, onClose }: {
  record: BillingRecord
  today: string
  linkedTo: string | null
  pay: ReturnType<typeof usePayBilling>
  onClose: () => void
}) {
  const [values, setValues] = useState<PaymentFormValues>(() => paymentFormOf(record, today))
  const [proof, setProof] = useState<File | null>(null)
  const [hasNotes, setHasNotes] = useState(false)
  const [isConfirming, setIsConfirming] = useState(false)

  useEffect(() => {
    document.getElementById('billing-payment-amount')?.focus()
  }, [])

  const change = (key: keyof PaymentFormValues): Change => (event) =>
    setValues((current) => ({ ...current, [key]: event.target.value }))

  // Tombol pertama hanya memeriksa isian lewat validasi peramban, pencatatan
  // baru terjadi setelah dikonfirmasi di tempat yang sama.
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setIsConfirming(true)
  }

  const confirm = () =>
    pay.mutate({ id: record.id, values, proof }, { onSuccess: onClose, onError: () => setIsConfirming(false) })

  return (
    <form onSubmit={submit} aria-label="Catat pembayaran" className="space-y-4 border-t border-slate-100 pt-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="billing-payment-amount"
          label="Nominal"
          type="number"
          inputMode="numeric"
          min={1}
          max={record.outstanding}
          step={1}
          required
          disabled={isConfirming}
          value={values.amount}
          onChange={change('amount')}
        />
        <Field
          id="billing-payment-date"
          label="Tanggal bayar"
          type="date"
          max={today}
          required
          disabled={isConfirming}
          value={values.paidAt}
          onChange={change('paidAt')}
        />
        <SelectField
          id="billing-payment-method"
          label="Metode"
          disabled={isConfirming}
          value={values.method}
          onChange={(event) => setValues((current) => ({ ...current, method: event.target.value as PaymentMethod }))}
        >
          {PAYMENT_METHODS.map((method) => (
            <option key={method} value={method}>
              {PAYMENT_METHOD_LABEL[method]}
            </option>
          ))}
        </SelectField>
        <ProofField file={proof} disabled={isConfirming} onChange={setProof} />
        {hasNotes ? (
          <>
            <Field
              id="billing-payment-reference"
              label="Referensi"
              placeholder="No. transfer"
              autoComplete="off"
              maxLength={PAYMENT_REFERENCE_MAX_LENGTH}
              disabled={isConfirming}
              value={values.reference}
              onChange={change('reference')}
            />
            <Field
              id="billing-payment-note"
              label="Catatan"
              autoComplete="off"
              maxLength={PAYMENT_NOTE_MAX_LENGTH}
              disabled={isConfirming}
              value={values.note}
              onChange={change('note')}
            />
          </>
        ) : null}
      </div>
      {hasNotes ? null : (
        <button
          type="button"
          disabled={isConfirming}
          onClick={() => setHasNotes(true)}
          className="rounded text-[13px] font-medium text-navy-700 underline-offset-2 hover:underline disabled:text-slate-400 disabled:no-underline pointer-coarse:min-h-11"
        >
          Tambah referensi atau catatan
        </button>
      )}

      {isConfirming ? (
        <p className="text-[13px] text-slate-700">
          Catat <span className="font-medium"><Money>{rupiah(Number(values.amount))}</Money></span>? Tidak bisa dibatalkan.
          {linkedTo ? ` Juga tercatat di ${linkedTo}.` : ''}
        </p>
      ) : null}
      {pay.isError ? <ErrorNote message={errorMessage(pay.error)} /> : null}
      <div className="flex flex-wrap items-center gap-2">
        {isConfirming ? (
          <Button key="confirm" isPending={pay.isPending} pendingLabel="Mencatat" onClick={confirm}>
            Ya, catat
          </Button>
        ) : (
          <Button key="submit" type="submit">Simpan</Button>
        )}
        {pay.isPending ? null : (
          <Button variant="subtle" onClick={isConfirming ? () => setIsConfirming(false) : onClose}>
            {isConfirming ? 'Kembali' : 'Batal'}
          </Button>
        )}
      </div>
    </form>
  )
}
