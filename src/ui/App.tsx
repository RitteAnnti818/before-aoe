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
])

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
