import {
  DEADLINE_TYPE_LABELS,
  RESEARCH_FIELD_LABELS,
  nextPaperDeadline,
  paperDeadline,
  type Conference,
} from '../../domain/conference'
import type { TimeDisplayStrategy } from '../../domain/conferenceList'
import type { Bookmark } from '../../domain/bookmark'
import { isDeadlinePassed } from '../../domain/deadline'
import { BookmarkButton, BookmarkMemo } from './BookmarkControls'
import { DdayBadge } from './DdayBadge'

interface Props {
  conference: Conference
  now: Date
  display: TimeDisplayStrategy
  bookmark?: Bookmark
  bookmarkPending: boolean
  bookmarksReady: boolean
  onToggleBookmark: () => void
  onSaveMemo: (memo: string) => Promise<string | null>
}

export function ConferenceCard({
  conference: c,
  now,
  display,
  bookmark,
  bookmarkPending,
  bookmarksReady,
  onToggleBookmark,
  onSaveMemo,
}: Props) {
  const main = nextPaperDeadline(c, now) ?? paperDeadline(c)
  const passed = main?.at ? isDeadlinePassed(main.at, now) : false
  const others = c.deadlines.filter((d) => d !== main && d.at)

  return (
    <article className={`rounded-xl border bg-white p-4 shadow-sm ${passed ? 'border-slate-200 opacity-70' : 'border-slate-200'}`}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">
            <a href={c.link} target="_blank" rel="noreferrer" className="hover:underline">
              {c.title} {c.year}
            </a>
          </h2>
          <p className="truncate text-sm text-slate-500" title={c.fullName}>
            {c.fullName}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <DdayBadge at={main?.at ?? null} estimated={main?.estimated} now={now} display={display} />
          {bookmarksReady && (
            <BookmarkButton on={!!bookmark} pending={bookmarkPending} onToggle={onToggleBookmark} title={`${c.title} ${c.year}`} />
          )}
        </div>
      </header>

      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex gap-2">
          <dt className="w-20 shrink-0 text-slate-500">Deadline</dt>
          <dd className="tabular-nums">
            {main?.at ? display.format(main.at) : 'TBD'}
            {main?.estimated && <span className="ml-1 text-amber-700">(est. from {c.estimatedFrom})</span>}
            {main?.round && <span className="ml-1 text-slate-500">· Round {main.round}</span>}
          </dd>
        </div>
        {(c.dates || c.location) && (
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-slate-500">Conference</dt>
            <dd>{[c.dates, c.location].filter(Boolean).join(' · ')}</dd>
          </div>
        )}
      </dl>

      {bookmark && <BookmarkMemo key={bookmark.memo} bookmark={bookmark} pending={bookmarkPending} onSave={onSaveMemo} />}

      {others.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-slate-500">
            {others.length} more {others.length === 1 ? 'date' : 'dates'}
          </summary>
          <ul className="mt-1 space-y-0.5 pl-1">
            {others.map((d, i) => (
              <li key={i} className="tabular-nums text-slate-600">
                {DEADLINE_TYPE_LABELS[d.type]}
                {d.round ? ` (Round ${d.round})` : ''}: {display.format(d.at!)}
                {d.estimated && ' (est.)'}
              </li>
            ))}
          </ul>
        </details>
      )}

      <footer className="mt-3 flex flex-wrap gap-1.5">
        {c.fields.map((f) => (
          <span key={f} className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
            {RESEARCH_FIELD_LABELS[f]}
          </span>
        ))}
        <span className="ml-auto text-xs text-slate-400">Source timezone: {c.sourceTimezone}</span>
      </footer>
    </article>
  )
}
