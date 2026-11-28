/**
 * 앱이 사용하는 인증 계약(Target 인터페이스).
 * UI와 서비스는 이 타입만 알고, Firebase SDK의 타입·에러 코드는 알지 못한다.
 * 실제 구현은 infra/auth/FirebaseAuthAdapter 가 담당한다 (Adapter 패턴).
 */

export interface AuthUser {
  uid: string
  email: string
  displayName: string | null
}

export type AuthErrorCode =
  | 'invalid-email'
  | 'invalid-credentials'
  | 'email-in-use'
  | 'weak-password'
  | 'too-many-requests'
  | 'network'
  | 'unknown'

export const AUTH_ERROR_MESSAGES: Record<AuthErrorCode, string> = {
  'invalid-email': 'Please enter a valid email address.',
  'invalid-credentials': 'Incorrect email or password.',
  'email-in-use': 'This email is already registered.',
  'weak-password': 'Password must be at least 6 characters.',
  'too-many-requests': 'Too many attempts. Please try again later.',
  network: 'Network error. Please check your connection.',
  unknown: 'Something went wrong. Please try again later.',
}

export class AuthError extends Error {
  readonly code: AuthErrorCode
  constructor(code: AuthErrorCode) {
    super(AUTH_ERROR_MESSAGES[code])
    this.name = 'AuthError'
    this.code = code
  }
}

export type Unsubscribe = () => void

export interface AuthService {
  /** 로그인 상태가 바뀔 때마다 호출된다. 최초 1회는 현재 상태로 호출된다. */
  onAuthStateChanged(listener: (user: AuthUser | null) => void): Unsubscribe
  signIn(email: string, password: string): Promise<AuthUser>
  signUp(email: string, password: string, displayName?: string): Promise<AuthUser>
  signOut(): Promise<void>
}

export interface CredentialsInput {
  email: string
  password: string
  passwordConfirm?: string
  mode: 'signIn' | 'signUp'
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * 서버에 요청하기 전 입력 검사. 문제가 있으면 필드별 메시지를 돌려준다.
 * 빈 객체면 통과.
 */
export function validateCredentials(input: CredentialsInput): Partial<Record<'email' | 'password' | 'passwordConfirm', string>> {
  const errors: Partial<Record<'email' | 'password' | 'passwordConfirm', string>> = {}
  const email = input.email.trim()

  if (!email) errors.email = 'Please enter your email.'
  else if (!EMAIL_PATTERN.test(email)) errors.email = AUTH_ERROR_MESSAGES['invalid-email']

  if (!input.password) errors.password = 'Please enter your password.'
  else if (input.mode === 'signUp' && input.password.length < 6) errors.password = AUTH_ERROR_MESSAGES['weak-password']

  if (input.mode === 'signUp' && input.password !== input.passwordConfirm) {
    errors.passwordConfirm = "Passwords don't match."
  }
  return errors
}
