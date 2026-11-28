import { useCallback, useEffect, useState } from 'react'
import { validateMemo, type Bookmark } from '../../domain/bookmark'
import { useAuth } from '../auth/useAuth'
import { useServices } from '../services/ServicesContext'

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready' }

/**
 * 즐겨찾기 상태와 동작.
 * 서버 저장이 끝난 뒤에만 화면 상태를 바꾼다(실패를 성공처럼 보이지 않기 위해).
 * 저장 중인 학회는 pending 에 들어가 버튼이 비활성화된다.
 */
export function useBookmarks() {
  const { user } = useAuth()
  const { bookmarks: repo } = useServices()
  const uid = user?.uid
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [items, setItems] = useState<Map<string, Bookmark>>(new Map())
  const [pending, setPending] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!uid) return
    let cancelled = false
    repo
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
  }, [repo, uid])

  /** failMessage 가 null 이면 상단 배너 대신 호출한 쪽에서 오류를 표시한다. */
  const run = useCallback(async (confId: string, action: () => Promise<void>, failMessage: string | null) => {
    setPending((p) => new Set(p).add(confId))
    setError(null)
    try {
      await action()
      return true
    } catch {
      if (failMessage) setError(failMessage)
      return false
    } finally {
      setPending((p) => {
        const next = new Set(p)
        next.delete(confId)
        return next
      })
    }
  }, [])

  const toggle = useCallback(
    (confId: string) => {
      if (!uid) return Promise.resolve(false)
      const isOn = items.has(confId)
      return run(
        confId,
        async () => {
          if (isOn) {
            await repo.remove(uid, confId)
            setItems((m) => {
              const next = new Map(m)
              next.delete(confId)
              return next
            })
          } else {
            const created = await repo.add(uid, confId)
            setItems((m) => new Map(m).set(confId, created))
          }
        },
        isOn ? "Couldn't remove the bookmark. Please try again." : "Couldn't save the bookmark. Please try again.",
      )
    },
    [items, repo, run, uid],
  )

  /** 메모 저장. 입력 오류면 저장하지 않고 메시지를 돌려준다. */
  const saveMemo = useCallback(
    async (confId: string, memo: string): Promise<string | null> => {
      if (!uid) return 'Please sign in again.'
      const trimmed = memo.trim()
      const invalid = validateMemo(trimmed)
      if (invalid) return invalid
      const ok = await run(
        confId,
        async () => {
          await repo.updateMemo(uid, confId, trimmed)
          setItems((m) => {
            const prev = m.get(confId)
            return prev ? new Map(m).set(confId, { ...prev, memo: trimmed }) : m
          })
        },
        null,
      )
      return ok ? null : "Couldn't save the note. Please try again."
    },
    [repo, run, uid],
  )

  return { load, items, pending, error, dismissError: () => setError(null), toggle, saveMemo }
}
