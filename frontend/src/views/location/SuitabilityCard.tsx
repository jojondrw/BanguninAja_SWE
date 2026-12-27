import type { ReactNode } from 'react'

import {
  VERDICT_LABEL,
  assessSuitability,
  type SuitabilityInput,
  type Verdict,
} from '../../models/suitability'
import { Chip } from '../components/ListTools'
import { Ring } from '../components/Ring'
import { EvaluatedAt } from './EvaluatedAt'

const VERDICT_TONE: Record<Verdict, string> = {
  meets_minimum: 'bg-emerald-100 text-emerald-800',
  needs_study: 'bg-amber-100 text-amber-800',
  below_minimum: 'bg-red-100 text-red-800',
  unassessable: 'bg-slate-100 text-slate-700',
}

export function VerdictChip({ verdict }: { verdict: Verdict }) {
  return <Chip label={VERDICT_LABEL[verdict]} tone={VERDICT_TONE[verdict]} />
}

// Skor, kesimpulan, dan alasannya di satu tempat supaya angkanya tidak
// diulang di bagian lain. children diisi tombol unduh laporan.
export function SuitabilitySummary({ children, evaluatedAt, ...props }: SuitabilityInput & { evaluatedAt?: string; children?: ReactNode }) {
  const { verdict, reason } = assessSuitability(props)

  return (
    <section aria-label="Kesimpulan skor" className="flex flex-wrap items-center gap-x-6 gap-y-4">
      <Ring value={props.score} size={104} label={String(props.score)} caption="dari 100" />
      <div className="min-w-0 flex-1 basis-60">
        <VerdictChip verdict={verdict} />
        <p className="mt-2 text-sm text-slate-600">{reason}</p>
        {evaluatedAt ? <EvaluatedAt at={evaluatedAt} isSimulated={props.isSimulated} /> : null}
      </div>
      {children}
    </section>
  )
}
