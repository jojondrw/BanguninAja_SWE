import { useEffect, useRef } from 'react'

import { useDimensions, useProfileWeights, useProjectNames, useSavedLocationDetails } from '../../controllers/useLocations'
import { PHYSICAL_DIMENSION_CODE } from '../../models/location'
import { dimensionBreakdown } from '../../models/suitability'
import { rupiah, shortDate } from '../../shared/format'
import { Card, LoadFailed, Loading } from '../components/Data'
import { Button } from '../components/Form'
import { Money } from '../components/Money'
import { Ring } from '../components/Ring'
import { DimensionBreakdown } from './DimensionBreakdown'
import { SiteReportPanel } from './ReportDownload'
import { RiskList } from './RiskList'
import { SuitabilitySummary } from './SuitabilityCard'

const COORDINATE_DIGITS = 5
const INDEX_DIGITS = 2

// Rincian lokasi yang pernah dievaluasi, dibuka dari penanda di peta. Konteks
// regulasi dan berita tidak disimpan saat evaluasi, jadi yang tampil adalah
// skor, risiko, dan data lokasi yang tersimpan, ditambah laporan PDF.
export function SavedLocationPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null)
  const details = useSavedLocationDetails([id])
  const dimensions = useDimensions()
  const site = details.locations[0]
  const projectNames = useProjectNames(site?.projectId ? [site.projectId] : [])

  useEffect(() => {
    panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [id])

  const weights = useProfileWeights(site?.buildingProfileId)
  const breakdown = dimensionBreakdown(
    (site?.dimensionScores ?? []).map((score) => ({
      code: dimensions.data?.find((dimension) => dimension.id === score.dimensionId)?.code ?? score.dimensionId,
      value: score.value,
    })),
    dimensions.data ?? [],
    weights.data ?? [],
  )

  return (
    <div ref={panelRef} className="scroll-mt-6 space-y-6">
      <Card
        title={site ? site.name : 'Rincian lokasi'}
        description={site ? `Dievaluasi ${shortDate(site.savedAt)}` : undefined}
        action={
          <Button variant="subtle" onClick={onClose}>
            Tutup rincian
          </Button>
        }
      >
        {details.isPending ? <Loading /> : null}
        {details.error ? <LoadFailed onRetry={details.retry} /> : null}
        {site ? (
          <div className="space-y-8">
            {site.scoreSimulated ? (
              <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
                <span className="font-semibold">Skor simulasi.</span> Evaluasi ulang sebelum dipakai untuk keputusan.
              </p>
            ) : null}
            {dimensions.data ? (
              <SuitabilitySummary
                score={site.score}
                physicalScore={breakdown.find((row) => row.code === PHYSICAL_DIMENSION_CODE)?.value}
                isSimulated={site.scoreSimulated}
                riskCodes={(site.riskFlags ?? []).map((flag) => flag.code)}
              >
                <SiteReportPanel savedLocationId={site.id} />
              </SuitabilitySummary>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <Ring value={site.score} size={104} label={String(site.score)} caption="dari 100" />
                <SiteReportPanel savedLocationId={site.id} />
              </div>
            )}

            <dl className="grid grid-cols-2 gap-x-8 gap-y-4 border-t border-slate-100 pt-6 sm:grid-cols-3">
              <Fact label="Proyek">{site.projectId ? (projectNames.get(site.projectId) ?? '...') : 'Tanpa proyek'}</Fact>
              <Fact label="Koordinat">
                <span className="tabular-nums">
                  {site.latitude.toFixed(COORDINATE_DIGITS)}, {site.longitude.toFixed(COORDINATE_DIGITS)}
                </span>
              </Fact>
              <Fact label="Harga tanah per m²">
                {site.landPricePerSqm > 0 ? <Money>{rupiah(site.landPricePerSqm)}</Money> : 'Tidak ada data'}
              </Fact>
              <Fact label="Indeks bahaya banjir">{site.floodIndex.toFixed(INDEX_DIGITS)}</Fact>
              <Fact label="Indeks bahaya gempa">{site.earthquakeIndex.toFixed(INDEX_DIGITS)}</Fact>
              <Fact label="Sumber skor">{site.scoreSimulated ? 'Simulasi' : 'Data GIS'}</Fact>
            </dl>

            <div className="grid gap-8 lg:grid-cols-2">
              <section>
                <h3 className="text-sm font-semibold text-slate-900">Skor per dimensi</h3>
                <div className="mt-1">
                  <DimensionBreakdown rows={breakdown} />
                </div>
              </section>

              <section>
                <h3 className="text-sm font-semibold text-slate-900">Penanda risiko</h3>
                <div className="mt-1">
                  <RiskList risks={site.riskFlags} />
                </div>
                {site.note ? <p className="mt-4 text-[13px] text-slate-600">Catatan: {site.note}</p> : null}
              </section>
            </div>
          </div>
        ) : null}
      </Card>
    </div>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-slate-900">{children}</dd>
    </div>
  )
}
