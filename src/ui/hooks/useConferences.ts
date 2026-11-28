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
              ? "You don't have permission to view conferences. Please sign in again."
              : "Couldn't load conferences. Check your connection and try again.",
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
