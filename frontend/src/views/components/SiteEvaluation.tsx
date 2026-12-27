import { lazy, Suspense, useState } from 'react'

import {
  useBuildingProfiles,
  useSavedLocations,
  useSiteEvaluate,
} from '../../controllers/useErp'
import { useScopedCan } from '../../controllers/useAccess'
import { useDimensions, useProfileWeights } from '../../controllers/useLocations'
import type { SavedLocation, SiteEvaluateResponse } from '../../models/erpApi'
import { PHYSICAL_DIMENSION_CODE } from '../../models/location'
import { projectOptions } from '../../models/lookupApi'
import { SiteReportPanel } from '../location/ReportDownload'
import { DimensionBreakdown } from '../location/DimensionBreakdown'
import { RiskList } from '../location/RiskList'
import { SavedLocationPanel } from '../location/SavedLocationPanel'
import { ScoreGuide } from '../location/ScoreGuide'
import { SuitabilitySummary } from '../location/SuitabilityCard'
import { suggestedProfileCode, type Project } from '../../models/project'
import { MINIMUM_SCORE, dimensionBreakdown } from '../../models/suitability'
import { Button, ErrorNote, Field } from './Form'
import { Card, Empty, Loading } from './Data'
import { SearchSelect } from './SearchSelect'
import { SelectMenu } from './SelectMenu'
import type { MapPoint } from './SiteMap'

const SiteMap = lazy(() =>
  import('./SiteMap').then((module) => ({ default: module.SiteMap })),
)

const MAX_LATITUDE = 90
const MAX_LONGITUDE = 180
const NO_SITES: SavedLocation[] = []

export const SITE_EVALUATION_ID = 'evaluasi-lokasi'

function toMapPoint(latitude: string, longitude: string): MapPoint | null {
  if (latitude.trim() === '' || longitude.trim() === '') {
    return null
  }
  const point = { latitude: Number(latitude), longitude: Number(longitude) }
  const isValid =
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    Math.abs(point.latitude) <= MAX_LATITUDE &&
    Math.abs(point.longitude) <= MAX_LONGITUDE

  return isValid ? point : null
}

function describeSites(shown: number, total: number, isProjectChosen: boolean): string {
  const scope = isProjectChosen ? ' di proyek ini' : ''
  if (total === 0) {
    return `Belum ada lokasi tersimpan${scope}.`
  }
  return shown < total ? `${shown} dari ${total} lokasi tersimpan${scope}` : `${total} lokasi tersimpan${scope}`
}

interface SiteEvaluationProps {
  // Kalau diisi, evaluasi selalu dikaitkan ke proyek ini dan pilihan proyek
  // disembunyikan. Dipakai di ruang kerja proyek.
  project?: Project
  focus: MapPoint | null
  onFocus: (point: MapPoint) => void
}

// Peta, formulir evaluasi, dan hasilnya. Dipakai bersama oleh /lokasi dan tab
// Analisis Lokasi di ruang kerja proyek.
export function SiteEvaluation({ project, focus, onFocus }: SiteEvaluationProps) {
  const evaluate = useSiteEvaluate()
  const profiles = useBuildingProfiles()
  const canEvaluate = useScopedCan('write')

  const [name, setName] = useState('')
  const [openedSiteId, setOpenedSiteId] = useState<string | null>(null)
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [chosenProfileId, setChosenProfileId] = useState('')
  const [chosenProjectId, setChosenProjectId] = useState('')

  const projectId = project ? project.id : chosenProjectId
  const suggestedCode = project ? suggestedProfileCode(project.type) : null
  const suggestedProfileId =
    profiles.data?.find((profile) => profile.code === suggestedCode)?.id ?? ''
  const buildingProfileId = chosenProfileId || suggestedProfileId

  const savedLocations = useSavedLocations(projectId || undefined)
  const sites = savedLocations.data?.items ?? NO_SITES
  const picked = toMapPoint(latitude, longitude)
  const result = evaluate.data

  function handlePick(point: MapPoint) {
    setLatitude(String(point.latitude))
    setLongitude(String(point.longitude))
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEvaluate) {
      return
    }

    const target = { latitude: Number(latitude), longitude: Number(longitude) }
    evaluate.mutate(
      {
        name: name.trim(),
        ...target,
        building_profile_id: buildingProfileId,
        project_id: projectId || undefined,
      },
      {
        onSuccess: () => {
          setOpenedSiteId(null)
          onFocus(target)
        },
      },
    )
  }

  return (
    <div className="space-y-8">
      <div id={SITE_EVALUATION_ID} className="scroll-mt-6">
        <Card
          title="Evaluasi lokasi"
          description={`Klik peta atau isi koordinat. Skor minimum ${MINIMUM_SCORE} dari 100.`}
          action={<ScoreGuide profile={profiles.data?.find((profile) => profile.id === buildingProfileId)} />}
        >
          <form onSubmit={handleSubmit} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
            <div className="min-w-0 space-y-2">
              <Suspense
                fallback={
                  <div className="flex h-80 items-center justify-center rounded-xl bg-slate-100 sm:h-96">
                    <p className="text-sm text-slate-500">Memuat peta...</p>
                  </div>
                }
              >
                <SiteMap
                  picked={picked}
                  sites={sites}
                  focus={focus}
                  onPick={handlePick}
                  onOpenSite={setOpenedSiteId}
                />
              </Suspense>

              {savedLocations.isPending ? (
                <p className="text-xs text-slate-500">Memuat lokasi tersimpan...</p>
              ) : null}

              {savedLocations.isError ? (
                <ErrorNote message="Gagal memuat lokasi tersimpan di peta." />
              ) : null}

              {savedLocations.data ? (
                <p role="status" className="text-xs text-slate-500">
                  {describeSites(sites.length, savedLocations.data.totalItems, projectId !== '')}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Field
                    id="location-name"
                    label="Nama lokasi"
                    placeholder="Contoh: Lokasi Proyek A"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </div>

                <div className="col-span-2">
                  <SelectMenu
                    label="Profil bangunan"
                    placeholder={profiles.isLoading ? 'Memuat profil bangunan...' : 'Pilih profil bangunan'}
                    options={(profiles.data ?? []).map((profile) => ({ value: profile.id, label: profile.name }))}
                    value={buildingProfileId}
                    onChange={setChosenProfileId}
                    hint={suggestedProfileId && project ? 'Dipilih otomatis dari jenis proyek.' : undefined}
                    required
                    disabled={profiles.isLoading}
                  />
                  {profiles.isError ? (
                    <p className="mt-1.5 text-xs text-red-600">Gagal mengambil daftar profil bangunan.</p>
                  ) : null}
                </div>

                <Field
                  id="latitude"
                  label="Lintang"
                  type="number"
                  step="any"
                  min={-MAX_LATITUDE}
                  max={MAX_LATITUDE}
                  placeholder="-6.200000"
                  value={latitude}
                  onChange={(event) => setLatitude(event.target.value)}
                  required
                />

                <Field
                  id="longitude"
                  label="Bujur"
                  type="number"
                  step="any"
                  min={-MAX_LONGITUDE}
                  max={MAX_LONGITUDE}
                  placeholder="106.816666"
                  value={longitude}
                  onChange={(event) => setLongitude(event.target.value)}
                  required
                />

                {project ? (
                  <div className="col-span-2">
                    <p className="text-sm font-medium text-slate-700">Proyek</p>
                    <p className="mt-1.5 text-sm text-slate-900">
                      {project.name} ({project.code})
                    </p>
                    <p className="mt-1.5 text-xs text-slate-500">
                      Peta hanya menampilkan lokasi proyek ini.
                    </p>
                  </div>
                ) : (
                  <ProjectSelect value={chosenProjectId} onChange={setChosenProjectId} />
                )}
              </div>

              {canEvaluate ? (
                <Button
                  type="submit"
                  isPending={evaluate.isPending}
                  pendingLabel="Menganalisis..."
                >
                  Evaluasi lokasi
                </Button>
              ) : (
                <p className="text-[13px] text-slate-500">
                  Evaluasi menyimpan lokasi baru, jadi hanya peran dengan akses ubah Analisis Lokasi yang bisa menjalankannya.
                </p>
              )}

              {evaluate.isError ? (
                <ErrorNote message={evaluate.error.message} />
              ) : null}
            </div>
          </form>
        </Card>
      </div>

      {evaluate.isPending ? (
        <Card title="Analisis">
          <Loading label="Mengambil skor, regulasi, dan konteks berita..." />
        </Card>
      ) : null}

      {openedSiteId ? <SavedLocationPanel id={openedSiteId} onClose={() => setOpenedSiteId(null)} /> : null}

      {result ? (
        <EvaluationResult
          result={result}
          profileId={evaluate.variables?.building_profile_id}
          evaluatedAt={new Date(evaluate.submittedAt).toISOString()}
        />
      ) : null}
    </div>
  )
}

// Komponen terpisah supaya daftar proyek hanya diambil di /lokasi, bukan di
// ruang kerja proyek yang proyeknya sudah pasti.
function ProjectSelect({ value, onChange }: { value: string; onChange: (projectId: string) => void }) {
  return (
    <div className="col-span-2">
      <SearchSelect
        {...projectOptions}
        id="project"
        label="Proyek (opsional)"
        placeholder="Cari proyek"
        hint="Kalau dipilih, peta hanya menampilkan lokasi proyek itu."
        allowEmpty
        emptyLabel="Tanpa proyek"
        value={value}
        onChange={(projectId) => onChange(projectId)}
      />
    </div>
  )
}

function EvaluationResult({ result, profileId, evaluatedAt }: {
  result: SiteEvaluateResponse
  profileId?: string
  evaluatedAt: string
}) {
  const dimensions = useDimensions()
  const weights = useProfileWeights(profileId)
  const { predictive } = result
  const breakdown = dimensionBreakdown(
    predictive.dimension_scores.map((score) => ({
      code: score.dimension_code,
      value: score.value,
      explanation: score.explanation,
    })),
    dimensions.data ?? [],
    weights.data ?? [],
  )

  return (
    <>
      {result.predictive.is_simulated ? (
        <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          <span className="font-semibold">Skor simulasi.</span> Layanan penilaian sedang tidak tersedia. Evaluasi ulang
          sebelum dipakai untuk keputusan.
        </p>
      ) : null}

      <Card>
        <SuitabilitySummary
          score={predictive.overall_score}
          physicalScore={predictive.dimension_scores.find((score) => score.dimension_code === PHYSICAL_DIMENSION_CODE)?.value}
          isSimulated={predictive.is_simulated}
          evaluatedAt={evaluatedAt}
          riskCodes={predictive.risk_flags.map((flag) => flag.code)}
        >
          <SiteReportPanel key={result.saved_location_id} savedLocationId={result.saved_location_id} />
        </SuitabilitySummary>
      </Card>

      <div className="grid gap-8 lg:grid-cols-2">
        <Card title="Skor per dimensi">
          {breakdown.length === 0 ? <Empty message="Belum ada skor dimensi." /> : <DimensionBreakdown rows={breakdown} />}
        </Card>

        <Card title="Penanda risiko" description="Tidak mengurangi skor.">
          <RiskList risks={predictive.risk_flags} />
        </Card>

        <Card
          title="Konteks regulasi"
          description="Tidak ikut dihitung dalam skor."
        >
          {result.descriptive?.regulasi ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-500">Zona</p>

                <p className="mt-1 text-sm font-medium text-slate-900">
                  {result.descriptive.regulasi.zona || '-'}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">Status data</p>

                <p className="mt-1 text-sm font-medium text-slate-900">
                  {result.descriptive.regulasi.is_simulated
                    ? 'Simulasi'
                    : 'RDTR'}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">KDB</p>

                <p className="mt-1 text-sm font-medium text-slate-900">
                  {result.descriptive.regulasi.kdb}%
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">KLB</p>

                <p className="mt-1 text-sm font-medium text-slate-900">
                  {result.descriptive.regulasi.klb}
                </p>
              </div>
            </div>
          ) : (
            <Empty message="Data regulasi tidak tersedia." />
          )}
        </Card>

        <Card title="Berita sekitar lokasi" description="Tidak ikut dihitung dalam skor.">
          {result.descriptive?.news.length ? (
            <div className="space-y-3">
              {result.descriptive.news.map((article) => (
                <a
                  key={`${article.url}-${article.title}`}
                  href={article.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-xl p-4 shadow-hairline transition-[background-color,transform] hover:bg-slate-50 motion-safe:active:scale-[0.99]"
                >
                  <p className="text-sm font-medium text-slate-900">
                    {article.title}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {article.source}
                    {article.published_at
                      ? ` · ${article.published_at}`
                      : ''}
                  </p>
                </a>
              ))}
            </div>
          ) : (
            <Empty message="Belum ada berita relevan untuk konteks lokasi ini." />
          )}
        </Card>
      </div>
    </>
  )
}
