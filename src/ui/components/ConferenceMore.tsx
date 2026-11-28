import { DEADLINE_TYPE_LABELS, type Conference, type ConferenceDeadline } from '../../domain/conference'
import type { TimeDisplayStrategy } from '../../domain/conferenceList'
import {
  formatPageLimit,
  isFromPreviousEdition,
  timelineStates,
  type EntryState,
  type OfficialTimeline,
  type TimelineEntry,
} from '../../domain/guideline'

interface Props {
  conference: Conference
  /** 카드 본문에 이미 표시한 대표 마감 */
  shown?: ConferenceDeadline
  display: TimeDisplayStrategy
  now: Date
}

/** 카드의 "More" 펼침 영역: 공식 일정표 + 투고 규정 */
export function ConferenceMore({ conference: c, shown, display, now }: Props) {
  const g = c.guideline
  const timeline = g?.timeline
  const timelineIsCurrent = timeline && !isFromPreviousEdition(timeline, c.year)

  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer select-none text-slate-500 hover:text-slate-800">More</summary>

      <div className="mt-2 space-y-4 rounded-md bg-slate-50 p-3">
        {timeline ? (
          <Timeline conference={c} timeline={timeline} display={display} now={now} />
        ) : (
          <OtherDates conference={c} shown={shown} display={display} />
        )}

        {/* 일정표가 이전 회차 것이면, 이번 회차 데이터(ccf)의 날짜도 함께 보여준다 */}
        {timeline && !timelineIsCurrent && <OtherDates conference={c} shown={shown} display={display} />}

        <section>
          <Heading>Submission guidelines</Heading>
          {!g || (g.pages.length === 0 && g.notes.length === 0) ? (
            <p className="text-slate-500">The official guidelines for this edition haven't been published yet.</p>
          ) : (
            <div className="space-y-2 text-slate-700">
              {g.pages.length > 0 && isFromPreviousEdition(g, c.year) && (
                <Banner>
                  From the {c.title} {g.edition} call for papers. The {c.year} rules may differ.
                </Banner>
              )}
              {(g.pages.length > 0 || g.review) && (
                <dl className="grid grid-cols-[5.5rem_1fr] gap-x-2 gap-y-1">
                  {g.pages.length > 0 && (
                    <>
                      <dt className="text-slate-500">Length</dt>
                      <dd>
                        {g.pages.length === 1 ? (
                          formatPageLimit(g.pages[0])
                        ) : (
                          <ul>
                            {g.pages.map((p, i) => (
                              <li key={i}>{formatPageLimit(p)}</li>
                            ))}
                          </ul>
                        )}
                      </dd>
                    </>
                  )}
                  {g.review && (
                    <>
                      <dt className="text-slate-500">Review</dt>
                      <dd className="capitalize">{g.review}</dd>
                    </>
                  )}
                </dl>
              )}
              {g.notes.length > 0 && (
                <ul className="list-disc space-y-0.5 pl-5 text-slate-600">
                  {g.notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              )}
              <SourceLink href={g.source} checked={g.checked} />
            </div>
          )}
        </section>
      </div>
    </details>
  )
}

function Timeline({
  conference: c,
  timeline,
  display,
  now,
}: {
  conference: Conference
  timeline: OfficialTimeline
  display: TimeDisplayStrategy
  now: Date
}) {
  const states = timelineStates(timeline.entries, now)
  const previous = isFromPreviousEdition(timeline, c.year)
  return (
    <section>
      <Heading>
        Official timeline · {c.title} {timeline.edition}
      </Heading>
      {previous && (
        <Banner>
          The {c.year} timeline hasn't been announced. These are the {timeline.edition} dates, shown for reference.
        </Banner>
      )}
      <ol className="mt-1 space-y-1">
        {timeline.entries.map((e, i) => (
          <TimelineRow key={i} entry={e} state={states[i]} display={display} />
        ))}
      </ol>
      <SourceLink href={timeline.source} />
    </section>
  )
}

const ROW_STYLE: Record<EntryState, string> = {
  past: 'text-slate-400',
  next: 'font-semibold text-slate-900',
  upcoming: 'text-slate-700',
  unknown: 'text-slate-700',
}

function TimelineRow({ entry: e, state, display }: { entry: TimelineEntry; state: EntryState; display: TimeDisplayStrategy }) {
  return (
    <li className={`grid grid-cols-[9.5rem_1fr] gap-x-2 ${ROW_STYLE[state]}`}>
      <span className="tabular-nums">
        {state === 'next' && <span aria-label="Next">▶ </span>}
        {formatEntryDate(e, display)}
      </span>
      <span>
        {e.event}
        {e.detail && <span className="block text-xs font-normal text-slate-500">{e.detail}</span>}
      </span>
    </li>
  )
}

/** 시각이 있는 행은 선택한 시간대로 변환, 날짜만 있는 행은 페이지 표기 그대로 */
function formatEntryDate(e: TimelineEntry, display: TimeDisplayStrategy): string {
  if (e.at) return display.format(e.at)
  if (e.dateText) return e.dateText
  const range = e.endDate ? `${e.date} – ${e.endDate.slice(5)}` : e.date
  return e.timezone ? `${range} (${e.timezone})` : (range ?? '')
}

function OtherDates({ conference: c, shown, display }: { conference: Conference; shown?: ConferenceDeadline; display: TimeDisplayStrategy }) {
  const others = c.deadlines.filter((d) => d !== shown && d.at)
  if (others.length === 0) return null
  return (
    <section>
      <Heading>Other dates</Heading>
      <ul className="space-y-0.5">
        {others.map((d, i) => (
          <li key={i} className="tabular-nums text-slate-700">
            {DEADLINE_TYPE_LABELS[d.type]}
            {d.round ? ` (Round ${d.round})` : ''}: {display.format(d.at!)}
            {d.estimated && ' (est.)'}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">{children}</h3>
}

function Banner({ children }: { children: React.ReactNode }) {
  return <p className="mb-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">{children}</p>
}

function SourceLink({ href, checked }: { href: string; checked?: string }) {
  return (
    <p className="mt-1 text-xs text-slate-400">
      <a href={href} target="_blank" rel="noreferrer" className="underline hover:text-slate-600">
        Official source
      </a>
      {checked && ` · checked ${checked}`}
    </p>
  )
}
