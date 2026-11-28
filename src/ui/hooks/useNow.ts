import { useEffect, useState } from 'react'

/** 현재 시각. intervalMs 마다 갱신되어 D-day·카운트다운이 저절로 바뀐다. */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}
