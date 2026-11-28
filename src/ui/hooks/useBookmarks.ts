import { useCallback, useEffect, useState } from 'react'
import type { Bookmark } from '../../domain/bookmark'
import { useAuth } from '../auth/useAuth'
import { useServices } from '../services/ServicesContext'

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready' }

/**
 * 즐겨찾기 화면 상태.
 * - 변경은 BookmarkService(Facade)에 맡기고,
 * - 목록 상태는 "bookmark.changed" 이벤트를 구독해 갱신한다(Observer).
 *   그래서 Undo 처럼 이 훅을 거치지 않은 변경도 화면에 그대로 반영된다.
 * - 이 훅에 남은 것은 화면 전용 상태(불러오기 상태, 저장 중 표시)뿐이다.
 */
export function useBookmarks() {
  const { user } = useAuth()
  const { bookmarks: service, events } = useServices()
  const uid = user?.uid
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [items, setItems] = useState<Map<string, Bookmark>>(new Map())
  const [pending, setPending] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!uid) return
    let cancelled = false
    service
      .list(uid)
      .then((list) => {
        if (cancelled) return
        setItems(new Map(list.map((b) => [b.confId, b])))
        setLoad({ status: 'ready' })
      })
      .catch(() => !cancelled && setLoad({ status: 'error' }))
    return () => {
      cancelled = true
    }
  }, [service, uid])

  useEffect(
    () =>
      events.subscribe('bookmark.changed', ({ confId, bookmark }) =>
        setItems((m) => {
          const next = new Map(m)
          if (bookmark) next.set(confId, bookmark)
          else next.delete(confId)
          return next
        }),
      ),
    [events],
  )

  const withPending = useCallback(async <T,>(confId: string, task: () => Promise<T>): Promise<T> => {
    setPending((p) => new Set(p).add(confId))
    try {
      return await task()
    } finally {
      setPending((p) => {
        const next = new Set(p)
        next.delete(confId)
        return next
      })
    }
  }, [])

  const toggle = useCallback(
    (confId: string, title: string) =>
      uid ? withPending(confId, () => service.toggle(uid, confId, title, items.get(confId))) : Promise.resolve(false),
    [items, service, uid, withPending],
  )

  const saveMemo = useCallback(
    (confId: string, memo: string, title: string): Promise<string | null> => {
      const current = items.get(confId)
      if (!uid || !current) return Promise.resolve('Please refresh the page and try again.')
      return withPending(confId, () => service.saveMemo(uid, current, memo, title))
    },
    [items, service, uid, withPending],
  )

  return { load, items, pending, toggle, saveMemo }
}
