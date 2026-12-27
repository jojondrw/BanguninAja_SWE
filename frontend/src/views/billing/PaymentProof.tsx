import { Dialog } from '@base-ui/react/dialog'
import { Paperclip, X } from 'lucide-react'
import { type ChangeEvent, useState } from 'react'

import { usePaymentProofUrl, useUploadPaymentProof } from '../../controllers/useBilling'
import { PAYMENT_PROOF_TYPES, PDF_TYPE, paymentProofProblem, type PaymentProof } from '../../models/paymentProof'
import { errorMessage } from '../../shared/errorMessage'
import { shortDate } from '../../shared/format'
import { Loading } from '../components/Data'
import { ErrorNote, LABEL_CLASS } from '../components/Form'

const ACCEPT = PAYMENT_PROOF_TYPES.join(',')
const LINK =
  'inline-flex items-center gap-1 rounded text-xs font-medium text-navy-700 underline-offset-2 hover:underline pointer-coarse:min-h-11'

function takeFile(event: ChangeEvent<HTMLInputElement>): File | null {
  const file = event.target.files?.[0] ?? null
  event.target.value = ''
  return file
}

export function ProofField({ file, disabled, onChange }: {
  file: File | null
  disabled: boolean
  onChange: (file: File | null) => void
}) {
  const [problem, setProblem] = useState<string | null>(null)

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const next = takeFile(event)
    if (!next) {
      return
    }
    const found = paymentProofProblem(next)
    setProblem(found)
    onChange(found ? null : next)
  }

  return (
    <div className="min-w-0">
      <p className={LABEL_CLASS}>Bukti bayar (opsional)</p>
      <div className="mt-1.5 flex items-center gap-1">
        <label
          className={`flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm shadow-control
                      transition-colors focus-within:border-navy-500 focus-within:ring-4 focus-within:ring-navy-500/15 ${
                        disabled ? 'cursor-not-allowed bg-slate-50 text-slate-500' : 'cursor-pointer bg-white hover:border-slate-300'
                      }`}
        >
          <Paperclip aria-hidden="true" className="size-4 shrink-0 text-slate-400" strokeWidth={1.8} />
          <span className={`truncate ${file ? 'text-slate-900' : 'text-slate-500'}`}>{file?.name ?? 'Pilih nota atau kuitansi'}</span>
          <input type="file" aria-label="Bukti bayar" accept={ACCEPT} disabled={disabled} onChange={choose} className="sr-only" />
        </label>
        {file && !disabled ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label={`Lepas ${file.name}`}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X aria-hidden="true" className="size-4" strokeWidth={1.8} />
          </button>
        ) : null}
      </div>
      {problem ? (
        <p role="alert" className="mt-1.5 text-xs text-red-600">{problem}</p>
      ) : (
        <p className="mt-1.5 text-xs text-slate-500">Foto atau PDF, maksimal 5 MB</p>
      )}
    </div>
  )
}

export function ProofActions({ paymentId, proof, canWrite }: {
  paymentId: string
  proof: PaymentProof | null
  canWrite: boolean
}) {
  const upload = useUploadPaymentProof()
  const [problem, setProblem] = useState<string | null>(null)

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = takeFile(event)
    if (!file) {
      return
    }
    const found = paymentProofProblem(file)
    setProblem(found)
    if (!found) {
      upload.mutate({ paymentId, file })
    }
  }

  const failure = problem ?? (upload.isError ? errorMessage(upload.error) : null)
  const uploadLabel = proof ? 'Ganti' : 'Unggah bukti'

  return (
    <div className="mt-1">
      <div className="flex flex-wrap items-center gap-x-3">
        {proof ? <ProofViewer paymentId={paymentId} proof={proof} /> : null}
        {!proof && !canWrite ? <span className="text-xs text-slate-500">Belum ada bukti</span> : null}
        {canWrite ? (
          <label className={`${LINK} cursor-pointer focus-within:ring-2 focus-within:ring-navy-500/40`}>
            {upload.isPending ? 'Mengunggah' : uploadLabel}
            <input
              type="file"
              aria-label={proof ? `Ganti bukti ${proof.fileName}` : 'Unggah bukti bayar'}
              accept={ACCEPT}
              disabled={upload.isPending}
              onChange={choose}
              className="sr-only"
            />
          </label>
        ) : null}
      </div>
      {failure ? <p role="alert" className="mt-1 text-xs text-red-600">{failure}</p> : null}
    </div>
  )
}

function ProofViewer({ paymentId, proof }: { paymentId: string; proof: PaymentProof }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className={LINK}>
        <Paperclip aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
        Lihat bukti
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-slate-900/40 transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[min(40rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl bg-white p-5 shadow-panel transition-opacity duration-150 outline-none data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Dialog.Title className="truncate text-[15px] font-semibold text-slate-900">{proof.fileName}</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs text-slate-500">Diunggah {shortDate(proof.uploadedAt)}</Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Tutup"
              className="-m-1.5 grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 pointer-coarse:size-11"
            >
              <X aria-hidden="true" className="size-4" strokeWidth={1.8} />
            </Dialog.Close>
          </div>
          <div className="mt-4 min-h-0 overflow-y-auto">
            <ProofContent paymentId={paymentId} proof={proof} />
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function ProofContent({ paymentId, proof }: { paymentId: string; proof: PaymentProof }) {
  const url = usePaymentProofUrl(paymentId, proof.uploadedAt)

  if (url.isError) {
    return <ErrorNote message={errorMessage(url.error)} />
  }
  if (!url.data) {
    return <Loading label="Memuat bukti..." />
  }
  if (proof.contentType === PDF_TYPE) {
    return (
      <a href={url.data} target="_blank" rel="noreferrer" className="text-sm font-medium text-navy-700 underline underline-offset-2">
        Buka PDF
      </a>
    )
  }
  return <img src={url.data} alt={`Bukti bayar ${proof.fileName}`} className="mx-auto max-w-full rounded-lg" />
}
