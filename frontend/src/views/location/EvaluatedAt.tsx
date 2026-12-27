import { Popover } from '@base-ui/react/popover'

import { SCORE_DATA_SOURCES } from '../../models/dataSources'
import { daysAgo, shortDate } from '../../shared/format'

export function EvaluatedAt({ at, isSimulated }: { at: string; isSimulated: boolean }) {
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[13px] text-slate-500">
      <p>
        Dievaluasi {shortDate(at)}, {daysAgo(at)}
      </p>
      {isSimulated ? null : <DataYears />}
    </div>
  )
}

function DataYears() {
  return (
    <Popover.Root>
      <Popover.Trigger className="-mx-1.5 inline-flex h-7 items-center rounded-md px-1.5 font-medium text-navy-700 transition-colors hover:bg-slate-100 data-[popup-open]:bg-slate-100 pointer-coarse:h-11">
        Tahun data
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="start" sideOffset={6} collisionPadding={16} className="z-50">
          <Popover.Popup className="max-h-[var(--available-height)] w-[min(22rem,var(--available-width))] overflow-y-auto rounded-2xl bg-white p-5 text-[13px] shadow-panel transition-opacity duration-150 outline-none data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            <Popover.Title className="text-[15px] font-semibold text-slate-900">Tahun data</Popover.Title>
            <ul className="mt-2 divide-y divide-slate-100">
              {SCORE_DATA_SOURCES.map((source) => (
                <li key={source.name} className="flex items-center justify-between gap-6 py-2.5">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{source.name}</p>
                    <p className="text-xs text-slate-500">{source.provider}</p>
                  </div>
                  <p className="shrink-0 text-slate-700 tabular-nums">{source.asOf}</p>
                </li>
              ))}
            </ul>
            <Popover.Description className="mt-2 text-xs text-slate-500">
              Aturan tata ruang bisa berubah setelah tanggal evaluasi. Cek lagi sebelum membeli lahan.
            </Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
