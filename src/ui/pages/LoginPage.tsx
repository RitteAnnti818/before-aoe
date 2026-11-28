import { useState } from 'react'
import { AuthError, validateCredentials } from '../../domain/auth'
import { useAuth } from '../auth/useAuth'

type Mode = 'signIn' | 'signUp'
type FieldErrors = ReturnType<typeof validateCredentials>

export function LoginPage() {
  const { service } = useAuth()
  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  function switchMode(next: Mode) {
    setMode(next)
    setFieldErrors({})
    setFormError(null)
  }

  async function handleSubmit(e: { preventDefault(): void }) {
    e.preventDefault()
    setFormError(null)
    const errors = validateCredentials({ email, password, passwordConfirm, mode })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      if (mode === 'signIn') await service.signIn(email, password)
      else await service.signUp(email, password, displayName)
      // 성공하면 RequireGuest 가 로그인 상태 변화를 감지해 원래 화면으로 이동시킨다.
    } catch (err) {
      setFormError(err instanceof AuthError ? err.message : 'Something went wrong. Please try again.')
      setSubmitting(false)
    }
  }

  const isSignUp = mode === 'signUp'

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight">ConfTrack</h1>
        <p className="mt-1 text-sm text-slate-600">Conference deadlines &amp; submission planner</p>

        <div className="mt-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-sm" role="tablist">
          {(['signIn', 'signUp'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => switchMode(m)}
              className={`rounded-md py-1.5 ${mode === m ? 'bg-white font-semibold shadow-sm' : 'text-slate-600'}`}
            >
              {m === 'signIn' ? 'Sign in' : 'Sign up'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {isSignUp && (
            <Field label="Name (optional)" id="displayName">
              <input
                id="displayName"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                autoComplete="nickname"
                className={inputClass(false)}
              />
            </Field>
          )}
          <Field label="Email" id="email" error={fieldErrors.email}>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              aria-invalid={!!fieldErrors.email}
              className={inputClass(!!fieldErrors.email)}
            />
          </Field>
          <Field label="Password" id="password" error={fieldErrors.password}>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              aria-invalid={!!fieldErrors.password}
              className={inputClass(!!fieldErrors.password)}
            />
          </Field>
          {isSignUp && (
            <Field label="Confirm password" id="passwordConfirm" error={fieldErrors.passwordConfirm}>
              <input
                id="passwordConfirm"
                type="password"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                autoComplete="new-password"
                aria-invalid={!!fieldErrors.passwordConfirm}
                className={inputClass(!!fieldErrors.passwordConfirm)}
              />
            </Field>
          )}

          {formError && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-slate-900 py-2 font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {submitting ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
          </button>
        </form>
      </div>
    </main>
  )
}

function Field({ label, id, error, children }: { label: string; id: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {children}
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  )
}

const inputClass = (invalid: boolean) =>
  `w-full rounded-md border px-3 py-2 outline-none focus:ring-2 ${
    invalid ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:ring-slate-200'
  }`
