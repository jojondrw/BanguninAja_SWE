import { type FormEvent, useState } from 'react'

import { useScopedCan } from '../../controllers/useAccess'
import {
  useDeleteEvaluation,
  useDownloadFinalReport,
  useEvaluations,
  useSaveEvaluation,
} from '../../controllers/useProjectWorkspace'
import {
  EVALUATION_TEXT_MAX_LENGTH,
  progressDeviation,
  type Evaluation,
  type EvaluationFormValues,
  type EvaluationPosition,
} from '../../models/evaluation'
import { isProjectClosed, scheduleStatus, type Project } from '../../models/project'
import { errorMessage } from '../../shared/errorMessage'
import { number, rupiahShort, shortDate } from '../../shared/format'
import { Card, Kpi, KpiRow, LoadFailed, Loading, Table, type Column } from '../components/Data'
import { Button, ErrorNote } from '../components/Form'
import { RowAction } from '../components/ListTools'
import { FormPanel, FormToggle } from '../components/RecordControls'
import { TextAreaField } from '../procurement/parts'
import { FormSection, InlineConfirm } from './parts'

const EMPTY_FORM: EvaluationFormValues = { findings: '', followUp: '' }

export function ProjectEvaluationTab({ project }: { project: Project }) {
  const overview = useEvaluations(project.id)

  if (overview.isPending) {
    return <Loading />
  }
  if (overview.isError) {
    return <LoadFailed onRetry={() => overview.refetch()} />
  }
  return (
    <div className="space-y-8">
      <PositionRow position={overview.data.current} />
      <EvaluationsCard project={project} items={overview.data.items} today={overview.data.current.date} />
      <FinalReportCard project={project} />
    </div>
  )
}

function PositionRow({ position }: { position: EvaluationPosition }) {
  const hasBudget = position.absorption !== null
  const remaining = position.budget - position.realized

  return (
    <KpiRow>
      <Kpi label="Progres" value={`${position.actualProgress}%`} note={scheduleStatus(progressDeviation(position)).label} />
      <Kpi label="Anggaran" value={rupiahShort(position.budget)} note={hasBudget ? undefined : 'belum ada anggaran'} />
      <Kpi
        label="Realisasi"
        value={rupiahShort(position.realized)}
        note={hasBudget ? `${position.absorption}% anggaran terpakai` : undefined}
      />
      <Kpi label="Sisa anggaran" value={rupiahShort(remaining)} note={remaining < 0 ? 'melebihi anggaran' : undefined} />
    </KpiRow>
  )
}

function EvaluationsCard({ project, items, today }: { project: Project; items: Evaluation[]; today: string }) {
  const [isWriting, setIsWriting] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const remove = useDeleteEvaluation(project.id)
  const canWrite = useScopedCan('write') && !isProjectClosed(project)
  const isRecordedToday = items.some((item) => item.date.slice(0, 10) === today.slice(0, 10))
  const editing = items.find((item) => item.id === editingId)

  const columns: Column<Evaluation>[] = [
    { header: 'Tanggal', cell: (row) => <span className="whitespace-nowrap">{shortDate(row.date)}</span> },
    {
      header: 'Progres',
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {row.actualProgress}%
          {row.plannedProgress === null ? null : (
            <span className="block text-xs text-slate-500">rencana {number(row.plannedProgress)}%</span>
          )}
        </span>
      ),
    },
    {
      header: 'Anggaran terpakai',
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {row.absorption === null ? '-' : `${row.absorption}%`}
          <span className="block text-xs text-slate-500">{rupiahShort(row.realized)}</span>
        </span>
      ),
    },
    { header: 'Temuan', cell: (row) => <LongText>{row.findings}</LongText> },
    { header: 'Tindak lanjut', cell: (row) => <LongText>{row.followUp || '-'}</LongText> },
  ]
  if (canWrite) {
    columns.push({
      header: 'Aksi',
      align: 'right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          <RowAction
            label={editingId === row.id ? 'Tutup' : 'Ubah'}
            isActive={editingId === row.id}
            onClick={() => {
              setIsWriting(false)
              setEditingId((current) => (current === row.id ? null : row.id))
            }}
          />
          <InlineConfirm
            label="Hapus"
            confirmLabel="Ya, hapus"
            pendingLabel="Menghapus"
            isPending={remove.isPending && remove.variables === row.id}
            onConfirm={() => remove.mutate(row.id)}
          />
        </div>
      ),
    })
  }

  return (
    <Card
      title="Monitoring dan evaluasi"
      action={
        canWrite && !isRecordedToday ? (
          <FormToggle
            isOpen={isWriting}
            openLabel="Catat monev"
            onToggle={() => {
              setEditingId(null)
              setIsWriting((open) => !open)
            }}
          />
        ) : undefined
      }
    >
      {isWriting && canWrite && !isRecordedToday ? (
        <FormPanel>
          <EvaluationForm projectId={project.id} evaluation={null} onDone={() => setIsWriting(false)} />
        </FormPanel>
      ) : null}
      {remove.isError ? (
        <div className="mb-4">
          <ErrorNote message={errorMessage(remove.error)} />
        </div>
      ) : null}
      <Table rows={items} columns={columns} emptyMessage="Belum ada catatan monev." />
      {editing && canWrite ? (
        <FormSection title={`Ubah monev ${shortDate(editing.date)}`}>
          <EvaluationForm key={editing.id} projectId={project.id} evaluation={editing} onDone={() => setEditingId(null)} />
        </FormSection>
      ) : null}
    </Card>
  )
}

function LongText({ children }: { children: string }) {
  return <p className="max-w-sm min-w-44 whitespace-pre-line">{children}</p>
}

function EvaluationForm({ projectId, evaluation, onDone }: {
  projectId: string
  evaluation: Evaluation | null
  onDone: () => void
}) {
  const [values, setValues] = useState<EvaluationFormValues>(() =>
    evaluation ? { findings: evaluation.findings, followUp: evaluation.followUp } : EMPTY_FORM,
  )
  const save = useSaveEvaluation(projectId)
  const idPrefix = evaluation ? 'evaluation-edit' : 'evaluation-new'

  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate({ id: evaluation?.id ?? null, values }, { onSuccess: onDone })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <TextAreaField
          id={`${idPrefix}-findings`}
          label="Temuan"
          placeholder="Struktur lantai 2 terlambat dua minggu"
          required
          rows={3}
          maxLength={EVALUATION_TEXT_MAX_LENGTH}
          value={values.findings}
          onChange={(event) => setValues((current) => ({ ...current, findings: event.target.value }))}
        />
        <TextAreaField
          id={`${idPrefix}-follow-up`}
          label="Tindak lanjut (opsional)"
          placeholder="Tambah satu regu sampai akhir bulan"
          rows={3}
          maxLength={EVALUATION_TEXT_MAX_LENGTH}
          value={values.followUp}
          onChange={(event) => setValues((current) => ({ ...current, followUp: event.target.value }))}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button type="submit" isPending={save.isPending} pendingLabel="Menyimpan">
          Simpan
        </Button>
        {evaluation ? null : <p className="text-xs text-slate-500">Progres dan anggaran terpakai hari ini ikut tersimpan.</p>}
      </div>
      {save.isError ? <ErrorNote message={errorMessage(save.error)} /> : null}
    </form>
  )
}

function FinalReportCard({ project }: { project: Project }) {
  const download = useDownloadFinalReport(project.id)
  const isCompleted = project.status === 'completed'

  return (
    <section className="rounded-2xl bg-white px-5 py-4 shadow-hairline sm:px-6 sm:py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">Laporan akhir</h2>
          {isCompleted ? null : (
            <p className="mt-0.5 text-[13px] text-slate-500">Proyek belum selesai, isinya masih sementara.</p>
          )}
        </div>
        <Button variant="subtle" isPending={download.isPending} pendingLabel="Menyiapkan" onClick={() => download.mutate()}>
          Unduh PDF
        </Button>
      </div>
      {download.isError ? (
        <div className="mt-3">
          <ErrorNote message={errorMessage(download.error)} />
        </div>
      ) : null}
    </section>
  )
}
