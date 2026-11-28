import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppEvents } from '../../services/events'
import { useServices } from '../services/ServicesContext'

type Toast = AppEvents['toast'] & { id: number; undoing?: boolean }

const DURATION_MS = { success: 6_000, error: 9_000 }

/**
 * 알림 토스트. "toast" 이벤트의 구독자(Observer)다.
 * 어떤 서비스가 알림을 보냈는지 모르며, Undo 버튼은 BookmarkService.undo 에 위임한다.
 */
export function ToastHost() {
  const { events, bookmarks } = useServices()
  const [toasts, setToasts] = useState<Toast[]>([])
  const seq = useRef(0)

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  useEffect(
    () =>
      events.subscribe('toast', (payload) => {
        const id = ++seq.current
        setToasts((t) => [...t.slice(-3), { ...payload, id }])
        setTimeout(() => dismiss(id), DURATION_MS[payload.kind])
      }),
    [events, dismiss],
  )

  async function undo(t: Toast) {
    if (!t.undoCommandId) return
    setToasts((all) => all.map((x) => (x.id === t.id ? { ...x, undoing: true } : x)))
    await bookmarks.undo(t.undoCommandId) // 결과는 새 toast 이벤트로 알려진다
    dismiss(t.id)
  }

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.kind === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-lg px-4 py-2.5 text-sm shadow-lg ${
            t.kind === 'error' ? 'bg-red-700 text-white' : 'bg-slate-900 text-white'
          }`}
        >
          <span className="flex-1">{t.message}</span>
          {t.undoCommandId && (
            <button
              type="button"
              onClick={() => undo(t)}
              disabled={t.undoing}
              className="font-semibold text-amber-300 hover:text-amber-200 disabled:opacity-50"
            >
              {t.undoing ? 'Undoing…' : 'Undo'}
            </button>
          )}
          <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-white/60 hover:text-white">
            ✕
          </button>
        </div>
      ))}
    </div>
  )
}
