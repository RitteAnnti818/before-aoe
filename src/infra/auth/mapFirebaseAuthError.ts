import type { AuthErrorCode } from '../../domain/auth'

/**
 * Firebase Auth 에러 코드(auth/...)를 앱의 AuthErrorCode 로 변환한다.
 * SDK에 의존하지 않는 순수 함수라 단위 테스트로 검증한다.
 */
const CODE_MAP: Record<string, AuthErrorCode> = {
  'auth/invalid-email': 'invalid-email',
  'auth/invalid-credential': 'invalid-credentials',
  'auth/invalid-login-credentials': 'invalid-credentials',
  'auth/wrong-password': 'invalid-credentials',
  'auth/user-not-found': 'invalid-credentials',
  'auth/user-disabled': 'invalid-credentials',
  'auth/email-already-in-use': 'email-in-use',
  'auth/weak-password': 'weak-password',
  'auth/too-many-requests': 'too-many-requests',
  'auth/network-request-failed': 'network',
}

export function mapFirebaseAuthError(error: unknown): AuthErrorCode {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String((error as { code: unknown }).code) : ''
  return CODE_MAP[code] ?? 'unknown'
}
