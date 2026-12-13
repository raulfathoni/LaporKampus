import type { ReportStatus } from '../types'

export const statusConfig: Record<ReportStatus, {
  label: string
  color: string
  background: string
  chartColor: string
}> = {
  'Menunggu Verifikasi': { label: 'Menunggu Verifikasi', color: '#A16207', background: '#FEF3C7', chartColor: '#EAB308' },
  'Menunggu Kelengkapan': { label: 'Menunggu Kelengkapan', color: '#2563EB', background: '#DBEAFE', chartColor: '#60A5FA' },
  'Ditunda / Menunggu Suku Cadang': { label: 'Ditunda', color: '#C2410C', background: '#FFEDD5', chartColor: '#F97316' },
  'Menunggu Stok Suku Cadang': { label: 'Menunggu Stok Suku Cadang', color: '#022759', background: '#FDE68A', chartColor: '#FCC34B' },
  Dikerjakan: { label: 'Dikerjakan', color: '#022759', background: '#DBEAFE', chartColor: '#022759' },
  Selesai: { label: 'Selesai', color: '#166534', background: '#DCFCE7', chartColor: '#16A34A' },
  Ditolak: { label: 'Ditolak', color: '#B91C1C', background: '#FEE2E2', chartColor: '#EF4444' },
}
