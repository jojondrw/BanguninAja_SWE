import { Accordion } from '@base-ui/react/accordion'
import { ChevronDown } from 'lucide-react'

import type { DimensionBreakdownRow } from '../../models/suitability'
import { number } from '../../shared/format'

const FULL_SCORE = 100

// Yang selalu tampil hanya nama, bobot, dan skor. Alasannya dibuka per baris.
export function DimensionBreakdown({ rows }: { rows: DimensionBreakdownRow[] }) {
  return (
    <Accordion.Root className="divide-y divide-slate-100">
      {rows.map((row) => (
        <Accordion.Item key={row.code} value={row.code}>
          <Accordion.Header>
            <Accordion.Trigger className="group block w-full rounded-md py-3 text-left">
              <span className="flex items-baseline justify-between gap-4">
                <span className="min-w-0 text-sm font-medium text-slate-900">
                  {row.name}
                  {row.weight !== null ? (
                    <span className="ml-2 text-xs font-normal text-slate-500 tabular-nums">bobot {row.weight}%</span>
                  ) : null}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-slate-900 tabular-nums">
                  {row.value}
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4 text-slate-400 group-data-[panel-open]:rotate-180 motion-safe:transition-transform"
                    strokeWidth={1.8}
                  />
                </span>
              </span>
              <span aria-hidden="true" className="mt-2 block h-1.5 overflow-hidden rounded-[2px] bg-slate-100">
                <span
                  className="block h-full rounded-[2px] bg-navy-600"
                  style={{ width: `${Math.max(0, Math.min(FULL_SCORE, row.value))}%` }}
                />
              </span>
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Panel className="h-[var(--accordion-panel-height)] overflow-hidden text-[13px] text-slate-600 data-[ending-style]:h-0 data-[starting-style]:h-0 motion-safe:transition-[height] motion-safe:duration-200">
            <div className="space-y-1 pb-3.5">
              <p>{row.explanation || row.indicator}</p>
              {row.contribution !== null ? <p>Menyumbang {number(row.contribution)} poin ke skor akhir.</p> : null}
            </div>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  )
}
