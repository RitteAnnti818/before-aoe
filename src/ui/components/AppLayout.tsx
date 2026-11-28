import { useState } from 'react'
import { Link, Outlet } from 'react-router'
import { AuthError } from '../../domain/auth'
import { useAuth } from '../auth/useAuth'
import { ToastHost } from './ToastHost'

export function AppLayout() {
  const { user, service } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSignOut() {
    setSigningOut(true)
    setError(null)
    try {
      await service.signOut()
    } catch (e) {
      setError(e instanceof AuthError ? e.message : 'Sign out failed. Please try again.')
      setSigningOut(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="text-lg font-bold tracking-tight">
            ConfTrack
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-slate-600 sm:inline">{user?.displayName || user?.email}</span>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-100 disabled:opacity-50"
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className="bg-red-50 px-4 py-2 text-center text-sm text-red-700">
            {error}
          </p>
        )}
      </header>
      <Outlet />
      <ToastHost />
    </div>
  )
}
