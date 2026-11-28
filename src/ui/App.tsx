import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import type { AuthService } from '../domain/auth'
import { AuthProvider } from './auth/AuthProvider'
import { RequireAuth, RequireGuest } from './auth/RouteGuards'
import { AppLayout } from './components/AppLayout'
import { ConferenceListPage } from './pages/ConferenceListPage'
import { LoginPage } from './pages/LoginPage'
import { ServicesContext, type AppServices } from './services/ServicesContext'

const router = createBrowserRouter([
  {
    element: <RequireGuest />,
    children: [{ path: '/login', element: <LoginPage /> }],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [{ path: '/', element: <ConferenceListPage /> }],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
], {
  // 하위 경로 배포(GitHub Pages: /before-aoe/)에서도 라우트가 맞도록 빌드 기본 경로를 따른다.
  basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/',
})

interface Props {
  authService: AuthService
  services: AppServices
}

export default function App({ authService, services }: Props) {
  return (
    <AuthProvider service={authService}>
      <ServicesContext.Provider value={services}>
        <RouterProvider router={router} />
      </ServicesContext.Provider>
    </AuthProvider>
  )
}
