import { statusConfig } from '../../config/statusConfig'
import type { ReportStatus } from '../../types'

export function StatusBadge({ status }: { status: ReportStatus }) {
  const config = statusConfig[status]
  return (
    <span
      className="status-badge"
      style={{ color: config.color, backgroundColor: config.background }}
    >
      {config.label}
    </span>
  )
}
