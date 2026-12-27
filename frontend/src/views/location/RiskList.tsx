import { Chip } from '../components/ListTools'

interface RiskItem {
  code: string
  severity: string
  message: string
}

// null berarti lokasi dievaluasi sebelum penanda risiko dicatat, bukan aman.
export function RiskList({ risks }: { risks: RiskItem[] | null }) {
  if (risks === null) {
    return <p className="text-[13px] text-slate-500">Belum tercatat. Evaluasi ulang untuk melihat risikonya.</p>
  }
  if (risks.length === 0) {
    return <p className="text-[13px] text-slate-500">Tidak ada risiko yang terdeteksi.</p>
  }
  return (
    <ul className="divide-y divide-slate-100">
      {risks.map((risk) => (
        <li key={`${risk.code}-${risk.message}`} className="flex items-center justify-between gap-4 py-3">
          <p className="min-w-0 text-[13px] text-slate-700">{risk.message}</p>
          {risk.severity === 'high' ? (
            <Chip label="Tinggi" tone="bg-red-100 text-red-800" />
          ) : (
            <Chip label="Sedang" tone="bg-amber-100 text-amber-800" />
          )}
        </li>
      ))}
    </ul>
  )
}
