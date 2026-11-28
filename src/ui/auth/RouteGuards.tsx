import { Navigate, Outlet, useLocation } from 'react-router'
import { FullPageSpinner } from '../components/FullPageSpinner'
import { useAuth } from './useAuth'

/** 로그인한 사용자만 통과. 아니면 로그인 화면으로 보내고, 로그인 후 원래 위치로 돌아오게 한다. */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullPageSpinner />
  if (status === 'signedOut') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

/** 로그인 화면처럼 비로그인 사용자 전용인 곳. 이미 로그인했다면 홈으로 보낸다. */
export function RequireGuest() {
  const { status } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  if (status === 'loading') return <FullPageSpinner />
  if (status === 'signedIn') return <Navigate to={from} replace />
  return <Outlet />
}
