import { useQuarterlyRealization } from '../../controllers/useProjectWorkspace'
import type { Project } from '../../models/project'
import { rupiahShort } from '../../shared/format'
import { Bar, Card, LoadFailed, Table, TableSkeleton } from '../components/Data'

export function QuarterlyRealizationCard({ project }: { project: Project }) {
  const quarters = useQuarterlyRealization(project.id)

  return (
    <Card title="Realisasi per kuartal">
      {quarters.isPending ? <TableSkeleton /> : null}
      {quarters.isError ? <LoadFailed onRetry={() => quarters.refetch()} /> : null}
      {quarters.data ? (
        <Table
          rows={quarters.data.map((row) => ({ ...row, id: `${row.year}-${row.quarter}` })).reverse()}
          emptyMessage="Belum ada transaksi kas."
          columns={[
            {
              header: 'Kuartal',
              cell: (row) => (
                <span className="whitespace-nowrap">
                  Q{row.quarter} {row.year}
                  {row.current ? <span className="ml-2 text-xs text-slate-500">berjalan</span> : null}
                </span>
              ),
            },
            { header: 'Realisasi', align: 'right', cell: (row) => rupiahShort(row.realized) },
            {
              header: 'Dari anggaran tahun',
              align: 'right',
              cell: (row) => (row.budgetShare === null ? 'belum ada anggaran' : <Bar percent={row.budgetShare} />),
            },
            { header: 'Dana masuk', align: 'right', cell: (row) => rupiahShort(row.received) },
            {
              header: 'Saldo',
              align: 'right',
              cell: (row) => (
                <span className={row.balance < 0 ? 'text-red-700' : undefined}>{rupiahShort(row.balance)}</span>
              ),
            },
          ]}
        />
      ) : null}
    </Card>
  )
}
