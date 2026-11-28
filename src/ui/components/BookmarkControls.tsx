import { useState } from 'react'
import { MEMO_MAX_LENGTH, type Bookmark } from '../../domain/bookmark'

export function BookmarkButton({
  on,
  pending,
  onToggle,
  title,
}: {
  on: boolean
  pending: boolean
  onToggle: () => void
  title: string
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={pending}
      aria-pressed={on}
      aria-label={on ? `Remove ${title} from bookmarks` : `Bookmark ${title}`}
      title={on ? 'Remove bookmark' : 'Bookmark'}
      className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xl leading-none hover:bg-slate-100 disabled:cursor-wait disabled:opacity-50 ${
        on ? 'text-amber-500' : 'text-slate-300'
      }`}
    >
      {on ? '★' : '☆'}
    </button>
  )
}

/** 즐겨찾기한 학회의 메모 보기·편집 */
export function BookmarkMemo({
  bookmark,
  pending,
  onSave,
}: {
  bookmark: Bookmark
  pending: boolean
  onSave: (memo: string) => Promise<string | null>
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(bookmark.memo)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    const err = await onSave(draft)
    setError(err)
    if (!err) setEditing(false)
  }

  if (!editing) {
    return (
      <div className="mt-2 flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm">
        <p className={`min-w-0 flex-1 whitespace-pre-wrap break-words ${bookmark.memo ? 'text-slate-700' : 'text-slate-400'}`}>
          {bookmark.memo || 'No note yet.'}
        </p>
        <button
          type="button"
          onClick={() => {
            setDraft(bookmark.memo)
            setError(null)
            setEditing(true)
          }}
          className="shrink-0 text-amber-800 underline"
        >
          {bookmark.memo ? 'Edit note' : 'Add note'}
        </button>
      </div>
    )
  }

  const tooLong = draft.trim().length > MEMO_MAX_LENGTH
  return (
    <div className="mt-2 space-y-1.5 rounded-md bg-amber-50 p-2 text-sm">
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        rows={2}
        autoFocus
        aria-label="Note"
        placeholder="e.g. Target paper: robot grasping"
        className="w-full resize-y rounded border border-amber-200 bg-white px-2 py-1 outline-none focus:ring-2 focus:ring-amber-200"
      />
      <div className="flex items-center gap-2">
        <span className={`text-xs tabular-nums ${tooLong ? 'text-red-600' : 'text-slate-500'}`}>
          {draft.trim().length}/{MEMO_MAX_LENGTH}
        </span>
        {error && (
          <span role="alert" className="text-xs text-red-600">
            {error}
          </span>
        )}
        <span className="ml-auto flex gap-2">
          <button type="button" onClick={() => setEditing(false)} disabled={pending} className="rounded px-2 py-1 hover:bg-amber-100">
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={pending}
            className="rounded bg-slate-900 px-2 py-1 font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {pending ? 'Saving…' : 'Save'}
          </button>
        </span>
      </div>
    </div>
  )
}
