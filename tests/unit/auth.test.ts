import { describe, expect, it } from 'vitest'
import { AUTH_ERROR_MESSAGES, AuthError, validateCredentials } from '../../src/domain/auth'
import { mapFirebaseAuthError } from '../../src/infra/auth/mapFirebaseAuthError'

describe('mapFirebaseAuthError: Firebase 에러 코드 → 앱 에러 코드 (Adapter)', () => {
  it.each([
    ['auth/invalid-email', 'invalid-email'],
    ['auth/invalid-credential', 'invalid-credentials'],
    ['auth/wrong-password', 'invalid-credentials'],
    ['auth/user-not-found', 'invalid-credentials'],
    ['auth/email-already-in-use', 'email-in-use'],
    ['auth/weak-password', 'weak-password'],
    ['auth/too-many-requests', 'too-many-requests'],
    ['auth/network-request-failed', 'network'],
  ])('%s → %s', (firebaseCode, appCode) => {
    expect(mapFirebaseAuthError({ code: firebaseCode })).toBe(appCode)
  })

  it('계정 존재 여부를 노출하지 않도록 "없는 계정"과 "틀린 비밀번호"를 같은 코드로 합친다', () => {
    expect(mapFirebaseAuthError({ code: 'auth/user-not-found' })).toBe(
      mapFirebaseAuthError({ code: 'auth/wrong-password' }),
    )
  })

  it.each([{ code: 'auth/something-new' }, new Error('boom'), null, 'string'])('모르는 에러는 unknown', (e) => {
    expect(mapFirebaseAuthError(e)).toBe('unknown')
  })

  it('AuthError 는 코드에 맞는 한국어 메시지를 가진다', () => {
    const err = new AuthError('email-in-use')
    expect(err.code).toBe('email-in-use')
    expect(err.message).toBe(AUTH_ERROR_MESSAGES['email-in-use'])
  })
})

describe('validateCredentials: 서버 요청 전 입력 검사', () => {
  it('로그인: 올바른 입력은 통과', () => {
    expect(validateCredentials({ mode: 'signIn', email: 'a@b.co', password: 'x' })).toEqual({})
  })

  it('빈 이메일·비밀번호는 각각 안내', () => {
    const errors = validateCredentials({ mode: 'signIn', email: '  ', password: '' })
    expect(errors.email).toBeDefined()
    expect(errors.password).toBeDefined()
  })

  it('이메일 형식 오류', () => {
    expect(validateCredentials({ mode: 'signIn', email: 'not-an-email', password: 'x' }).email).toBe(
      AUTH_ERROR_MESSAGES['invalid-email'],
    )
  })

  it('회원가입: 6자 미만 비밀번호 거절', () => {
    const errors = validateCredentials({ mode: 'signUp', email: 'a@b.co', password: '12345', passwordConfirm: '12345' })
    expect(errors.password).toBe(AUTH_ERROR_MESSAGES['weak-password'])
  })

  it('회원가입: 비밀번호 확인 불일치 거절', () => {
    const errors = validateCredentials({ mode: 'signUp', email: 'a@b.co', password: '123456', passwordConfirm: '123457' })
    expect(errors.passwordConfirm).toBeDefined()
  })

  it('로그인에서는 비밀번호 길이를 검사하지 않는다 (기존 계정 보호)', () => {
    expect(validateCredentials({ mode: 'signIn', email: 'a@b.co', password: '1' })).toEqual({})
  })
})
