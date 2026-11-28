import { useEffect, useState, type ReactNode } from 'react'
import type { AuthService, AuthUser } from '../../domain/auth'
import { AuthContext, type AuthStatus } from './AuthContext'

/** 로그인 상태를 구독해 하위 화면에 공유한다. 구현체(service)는 밖에서 주입한다. */
export function AuthProvider({ service, children }: { service: AuthService; children: ReactNode }) {
  const [state, setState] = useState<{ status: AuthStatus; user: AuthUser | null }>({
    status: 'loading',
    user: null,
  })

  useEffect(
    () =>
      service.onAuthStateChanged((user) => {
        setState({ status: user ? 'signedIn' : 'signedOut', user })
      }),
    [service],
  )

  return <AuthContext.Provider value={{ ...state, service }}>{children}</AuthContext.Provider>
}
