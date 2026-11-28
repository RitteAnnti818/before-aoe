import { useCallback, useEffect, useState } from 'react'
import type { Conference } from '../../domain/conference'
import { useServices } from '../services/ServicesContext'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; conferences: Conference[] }

export function useConferences() {
  const { conferences } = useServices()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    conferences
      .listActive()
      .then((list) => !cancelled && setState({ status: 'ready', conferences: list }))
      .catch((e: unknown) => {
        if (cancelled) return
        const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : ''
        setState({
          status: 'error',
          message:
            code === 'permission-denied'
              ? '학회 정보를 볼 권한이 없습니다. 다시 로그인해 주세요.'
              : '학회 정보를 불러오지 못했습니다. 네트워크를 확인하고 다시 시도해 주세요.',
        })
      })
    return () => {
      cancelled = true
    }
  }, [conferences, attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  return { state, retry }
}
