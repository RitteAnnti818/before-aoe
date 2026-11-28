import { createContext } from 'react'
import type { AuthService, AuthUser } from '../../domain/auth'

export type AuthStatus = 'loading' | 'signedIn' | 'signedOut'

export interface AuthContextValue {
  status: AuthStatus
  user: AuthUser | null
  service: AuthService
}

export const AuthContext = createContext<AuthContextValue | null>(null)
