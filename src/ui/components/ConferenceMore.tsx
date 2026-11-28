import { DEADLINE_TYPE_LABELS, type Conference, type ConferenceDeadline } from '../../domain/conference'
import type { TimeDisplayStrategy } from '../../domain/conferenceList'
import { formatPageLimit, isFromPreviousEdition } from '../../domain/guideline'

interface Props {
  conference: Conference
  /** 카드 본문에 이미 표시한 대표 마감 (중복 표시하지 않음) */
  shown?: ConferenceDeadline
  display: TimeDisplayStrategy
}

/** 카드의 "More" 펼침 영역: 다른 일정 + 투고 규정 */
export function ConferenceMore({ conference: c, shown, display }: Props) {
  const others = c.deadlines.filter((d) => d !== shown && d.at)
  const g = c.guideline

  return (
    <details className="group mt-2 text-sm">
      <summary className="cursor-pointer select-none text-slate-500 hover:text-slate-800">More</summary>

      <div className="mt-2 space-y-3 rounded-md bg-slate-50 p-3">
        {others.length > 0 && (
          <section>
            <h3 className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Other dates</h3>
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
        )}

        <section>
          <h3 className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Submission guidelines</h3>
          {!g ? (
            <p className="text-slate-500">The official guidelines for this edition haven't been published yet.</p>
          ) : (
            <div className="space-y-2 text-slate-700">
              {isFromPreviousEdition(g, c.year) && (
                <p className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">
                  From the {c.title} {g.edition} call for papers. The {c.year} rules may differ.
                </p>
              )}

              <dl className="grid grid-cols-[5.5rem_1fr] gap-x-2 gap-y-1">
                <dt className="text-slate-500">Length</dt>
                <dd>
                  {g.pages.length === 0 ? (
                    'Not specified'
                  ) : g.pages.length === 1 ? (
                    formatPageLimit(g.pages[0])
                  ) : (
                    <ul>
                      {g.pages.map((p, i) => (
                        <li key={i}>{formatPageLimit(p)}</li>
                      ))}
                    </ul>
                  )}
                </dd>
                {g.review && (
                  <>
                    <dt className="text-slate-500">Review</dt>
                    <dd className="capitalize">{g.review}</dd>
                  </>
                )}
              </dl>

              {g.stages.length > 0 && (
                <div>
                  <p className="text-slate-500">Process</p>
                  <ol className="mt-0.5 space-y-0.5">
                    {g.stages.map((s, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="w-4 shrink-0 text-right text-slate-400 tabular-nums">{i + 1}.</span>
                        <span>
                          {s.name}
                          {s.at && <span className="tabular-nums text-slate-600"> — {display.format(s.at)}</span>}
                          {s.detail && <span className="block text-xs text-slate-500">{s.detail}</span>}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {g.notes.length > 0 && (
                <ul className="list-disc space-y-0.5 pl-5 text-slate-600">
                  {g.notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              )}

              <p className="text-xs text-slate-400">
                <a href={g.source} target="_blank" rel="noreferrer" className="underline hover:text-slate-600">
                  Official source
                </a>{' '}
                · checked {g.checked}
              </p>
            </div>
          )}
        </section>
      </div>
    </details>
  )
}
