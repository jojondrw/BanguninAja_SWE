import { Popover } from '@base-ui/react/popover'
import { CircleHelp } from 'lucide-react'

import { useDimensions, useProfileWeights } from '../../controllers/useLocations'
import type { BuildingProfile } from '../../models/erpApi'
import { MINIMUM_SCORE, highScoreMeaning } from '../../models/suitability'

// Penjelasan singkat untuk pengguna. Rincian metode ada di
// docs/pengujian/skor-minimum.md dan validasi-bobot.md.
export function ScoreGuide({ profile }: { profile: BuildingProfile | undefined }) {
  const dimensions = useDimensions()
  const weights = useProfileWeights(profile?.id)

  return (
    <Popover.Root>
      <Popover.Trigger className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-navy-700 transition-colors hover:bg-slate-100 data-[popup-open]:bg-slate-100">
        <CircleHelp aria-hidden="true" className="size-4" strokeWidth={1.8} />
        Cara skor dihitung
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={6} collisionPadding={16} className="z-50">
          <Popover.Popup className="max-h-[var(--available-height)] w-[min(24rem,var(--available-width))] overflow-y-auto rounded-2xl bg-white p-5 text-[13px] shadow-panel transition-opacity duration-150 outline-none data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            <Popover.Title className="text-[15px] font-semibold text-slate-900">
              {profile ? `Bobot untuk ${profile.name}` : 'Cara skor dihitung'}
            </Popover.Title>
            {profile ? null : (
              <Popover.Description className="mt-1 text-slate-500">
                Pilih profil bangunan untuk melihat bobotnya.
              </Popover.Description>
            )}

            <ul className="mt-2 divide-y divide-slate-100">
              {(dimensions.data ?? []).map((dimension) => {
                const weight = weights.data?.find((item) => item.dimensionId === dimension.id)
                return (
                  <li key={dimension.id} className="flex items-center justify-between gap-6 py-2.5">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">{dimension.name}</p>
                      <p className="text-xs text-slate-500">
                        {highScoreMeaning(dimension.code, profile?.code) ?? dimension.description}
                      </p>
                    </div>
                    {weight ? (
                      <p className="shrink-0 font-semibold text-slate-900 tabular-nums">{weight.percent}%</p>
                    ) : null}
                  </li>
                )
              })}
            </ul>

            <p className="mt-2 text-xs text-slate-500">
              Minimum {MINIMUM_SCORE} kira-kira titik tengah 1.489 lokasi sampel, bukan jaminan proyek berhasil.
            </p>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
