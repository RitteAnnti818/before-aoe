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
  'invalid-email': '이메일 형식이 올바르지 않습니다.',
  'invalid-credentials': '이메일 또는 비밀번호가 일치하지 않습니다.',
  'email-in-use': '이미 가입된 이메일입니다.',
  'weak-password': '비밀번호는 6자 이상이어야 합니다.',
  'too-many-requests': '시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.',
  network: '네트워크 연결을 확인해 주세요.',
  unknown: '알 수 없는 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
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

  if (!email) errors.email = '이메일을 입력해 주세요.'
  else if (!EMAIL_PATTERN.test(email)) errors.email = AUTH_ERROR_MESSAGES['invalid-email']

  if (!input.password) errors.password = '비밀번호를 입력해 주세요.'
  else if (input.mode === 'signUp' && input.password.length < 6) errors.password = AUTH_ERROR_MESSAGES['weak-password']

  if (input.mode === 'signUp' && input.password !== input.passwordConfirm) {
    errors.passwordConfirm = '비밀번호가 서로 다릅니다.'
  }
  return errors
}
