import { useBudgetAbsorption } from '../../controllers/useProjectWorkspace'
import type { Project } from '../../models/project'
import { absorptionNote, SPENDING_CATEGORY_LABEL } from '../../models/spending'
import { rupiahShort } from '../../shared/format'
import { Card, LoadFailed, Table, TableSkeleton } from '../components/Data'

export function CategoryAbsorptionCard({ project }: { project: Project }) {
  const absorption = useBudgetAbsorption(project.id)

  return (
    <Card title="Serapan RAB per kategori" description={`Progres proyek ${project.progress}%`}>
      {absorption.isPending ? <TableSkeleton /> : null}
      {absorption.isError ? <LoadFailed onRetry={() => absorption.refetch()} /> : null}
      {absorption.data ? (
        <Table
          rows={absorption.data.map((row) => ({ ...row, id: row.category }))}
          emptyMessage="Belum ada RAB atau pengeluaran."
          columns={[
            { header: 'Kategori', cell: (row) => SPENDING_CATEGORY_LABEL[row.category] },
            {
              header: 'Terpakai',
              cell: (row) => <AbsorptionBar percent={row.absorption} note={absorptionNote(row, project.progress)} />,
            },
            { header: 'RAB', align: 'right', cell: (row) => rupiahShort(row.planned) },
            { header: 'Realisasi', align: 'right', cell: (row) => rupiahShort(row.realized) },
          ]}
        />
      ) : null}
    </Card>
  )
}

function AbsorptionBar({ percent, note }: { percent: number | null; note: string }) {
  return (
    <div className="min-w-40">
      <div className="flex items-center gap-3">
        <span className="h-1.5 flex-1 overflow-hidden rounded-[2px] bg-slate-100">
          <span className="bar-fill block h-full rounded-[2px]" style={{ width: `${Math.min(100, percent ?? 0)}%` }} />
        </span>
        <span className="w-11 text-right tabular-nums">{percent === null ? '-' : `${percent}%`}</span>
      </div>
      <p className={`mt-0.5 text-xs ${note === 'melebihi RAB' ? 'font-medium text-red-700' : 'text-slate-500'}`}>{note}</p>
    </div>
  )
}
