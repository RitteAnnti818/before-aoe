import { useMemo, useState } from 'react'
import { RESEARCH_FIELDS, RESEARCH_FIELD_LABELS, type ResearchField } from '../../domain/conference'
import {
  EMPTY_FILTER,
  SORT_STRATEGIES,
  TIME_DISPLAYS,
  buildConferenceList,
  type ConferenceFilter,
} from '../../domain/conferenceList'
import { ConferenceCard } from '../components/ConferenceCard'
import { useBookmarks } from '../hooks/useBookmarks'
import { useConferences } from '../hooks/useConferences'
import { useNow } from '../hooks/useNow'

export function ConferenceListPage() {
  const { state, retry } = useConferences()
  const bookmarks = useBookmarks()
  const now = useNow()
  const [filter, setFilter] = useState<ConferenceFilter>(EMPTY_FILTER)
  const [sortId, setSortId] = useState<string>(SORT_STRATEGIES[0].id)
  const [displayId, setDisplayId] = useState<string>(TIME_DISPLAYS[0].id)

  const sort = SORT_STRATEGIES.find((s) => s.id === sortId) ?? SORT_STRATEGIES[0]
  const display = TIME_DISPLAYS.find((d) => d.id === displayId) ?? TIME_DISPLAYS[0]

  const bookmarkItems = bookmarks.items
  const list = useMemo(
    () =>
      state.status === 'ready'
        ? buildConferenceList(state.conferences, filter, sort, { now, bookmarked: new Set(bookmarkItems.keys()) })
        : [],
    [state, filter, sort, now, bookmarkItems],
  )

  const toggleField = (f: ResearchField) =>
    setFilter((prev) => ({
      ...prev,
      fields: prev.fields.includes(f) ? prev.fields.filter((x) => x !== f) : [...prev.fields, f],
    }))

  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="text-2xl font-bold tracking-tight">Conference Deadlines</h1>

      <section className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white p-4" aria-label="Filters and sorting">
        <input
          type="search"
          placeholder="Search by name or location"
          value={filter.query}
          onChange={(e) => setFilter((p) => ({ ...p, query: e.target.value }))}
          className="w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-slate-200"
        />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {RESEARCH_FIELDS.map((f) => {
            const on = filter.fields.includes(f)
            return (
              <button
                key={f}
                type="button"
                aria-pressed={on}
                onClick={() => toggleField(f)}
                className={`rounded-full border px-3 py-1 ${on ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 hover:bg-slate-100'}`}
              >
                {RESEARCH_FIELD_LABELS[f]}
              </button>
            )
          })}
          <label className="ml-1 flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={filter.openOnly}
              onChange={(e) => setFilter((p) => ({ ...p, openOnly: e.target.checked }))}
            />
            Open deadlines only
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={filter.bookmarkedOnly}
              disabled={bookmarks.load.status !== 'ready'}
              onChange={(e) => setFilter((p) => ({ ...p, bookmarkedOnly: e.target.checked }))}
            />
            Bookmarked only ({bookmarks.items.size})
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-1.5">
            Sort by
            <select value={sortId} onChange={(e) => setSortId(e.target.value)} className="rounded-md border border-slate-300 px-2 py-1">
              {SORT_STRATEGIES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex overflow-hidden rounded-md border border-slate-300" role="group" aria-label="Display timezone">
            {TIME_DISPLAYS.map((d) => (
              <button
                key={d.id}
                type="button"
                aria-pressed={displayId === d.id}
                onClick={() => setDisplayId(d.id)}
                className={`px-3 py-1 ${displayId === d.id ? 'bg-slate-900 text-white' : 'hover:bg-slate-100'}`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {bookmarks.load.status === 'error' && (
        <p role="alert" className="mt-4 rounded-md bg-amber-50 px-4 py-2 text-sm text-amber-800">
          Couldn't load your bookmarks. Refresh the page to try again.
        </p>
      )}
      {bookmarks.error && (
        <div role="alert" className="mt-4 flex items-center justify-between rounded-md bg-red-50 px-4 py-2 text-sm text-red-700">
          {bookmarks.error}
          <button type="button" onClick={bookmarks.dismissError} aria-label="Dismiss" className="px-2">
            ✕
          </button>
        </div>
      )}

      <section className="mt-4" aria-live="polite">
        {state.status === 'loading' && <p className="py-10 text-center text-slate-500">Loading conferences…</p>}

        {state.status === 'error' && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-700">
            <p>{state.message}</p>
            <button type="button" onClick={retry} className="mt-3 rounded-md border border-red-300 bg-white px-3 py-1.5 text-sm hover:bg-red-100">
              Try again
            </button>
          </div>
        )}

        {state.status === 'ready' && state.conferences.length === 0 && (
          <p className="py-10 text-center text-slate-500">No conferences yet. Run the data sync first.</p>
        )}

        {state.status === 'ready' && state.conferences.length > 0 && (
          <>
            <p className="mb-2 text-sm text-slate-500">
              {list.length} {list.length === 1 ? 'conference' : 'conferences'} · times in {display.label}
            </p>
            {list.length === 0 ? (
              <div className="py-10 text-center text-slate-500">
                <p>No conferences match your filters.</p>
                <button type="button" onClick={() => setFilter(EMPTY_FILTER)} className="mt-2 text-sm underline">
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {list.map((c) => (
                  <ConferenceCard
                    key={c.id}
                    conference={c}
                    now={now}
                    display={display}
                    bookmark={bookmarks.items.get(c.id)}
                    bookmarkPending={bookmarks.pending.has(c.id)}
                    bookmarksReady={bookmarks.load.status === 'ready'}
                    onToggleBookmark={() => bookmarks.toggle(c.id)}
                    onSaveMemo={(memo) => bookmarks.saveMemo(c.id, memo)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  )
}
