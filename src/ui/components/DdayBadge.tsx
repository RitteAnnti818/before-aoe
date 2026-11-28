import { calendarDaysUntil, isDeadlinePassed } from '../../domain/deadline'
import type { TimeDisplayStrategy } from '../../domain/conferenceList'

interface Props {
  at: Date | null
  estimated?: boolean
  now: Date
  display: TimeDisplayStrategy
}

export function DdayBadge({ at, estimated, now, display }: Props) {
  if (!at) return <Badge className="bg-slate-100 text-slate-500">TBD</Badge>

  const label = display.dDay(at, now)
  if (isDeadlinePassed(at, now)) return <Badge className="bg-slate-100 text-slate-400">{label}</Badge>

  const days = calendarDaysUntil(at, now, display.offset)
  const tone =
    days <= 7 ? 'bg-red-100 text-red-700' : days <= 30 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'

  return (
    <Badge className={`${tone} ${estimated ? 'border border-dashed border-current' : ''}`}>
      {label}
      {estimated && ' (est.)'}
    </Badge>
  )
}

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-sm font-semibold tabular-nums ${className}`}>
      {children}
    </span>
  )
}
