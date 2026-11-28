import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth'
import { AuthError, type AuthService, type AuthUser, type Unsubscribe } from '../../domain/auth'
import { mapFirebaseAuthError } from './mapFirebaseAuthError'

/**
 * Adapter: Firebase Auth SDK(Adaptee)를 앱의 AuthService(Target) 인터페이스에 맞춘다.
 * - Firebase User → AuthUser 변환
 * - Firebase 에러 코드 → AuthError(한국어 메시지) 변환
 */
export class FirebaseAuthAdapter implements AuthService {
  private readonly auth: Auth

  constructor(auth: Auth) {
    this.auth = auth
  }

  onAuthStateChanged(listener: (user: AuthUser | null) => void): Unsubscribe {
    return onAuthStateChanged(this.auth, (user) => listener(user ? toAuthUser(user) : null))
  }

  async signIn(email: string, password: string): Promise<AuthUser> {
    try {
      const cred = await signInWithEmailAndPassword(this.auth, email.trim(), password)
      return toAuthUser(cred.user)
    } catch (e) {
      throw new AuthError(mapFirebaseAuthError(e))
    }
  }

  async signUp(email: string, password: string, displayName?: string): Promise<AuthUser> {
    try {
      const cred = await createUserWithEmailAndPassword(this.auth, email.trim(), password)
      const name = displayName?.trim()
      if (name) await updateProfile(cred.user, { displayName: name })
      return toAuthUser(cred.user)
    } catch (e) {
      throw new AuthError(mapFirebaseAuthError(e))
    }
  }

  async signOut(): Promise<void> {
    try {
      await signOut(this.auth)
    } catch (e) {
      throw new AuthError(mapFirebaseAuthError(e))
    }
  }
}

function toAuthUser(user: User): AuthUser {
  return { uid: user.uid, email: user.email ?? '', displayName: user.displayName }
}
