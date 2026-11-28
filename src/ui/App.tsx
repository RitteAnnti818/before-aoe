import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import type { AuthService } from '../domain/auth'
import { AuthProvider } from './auth/AuthProvider'
import { RequireAuth, RequireGuest } from './auth/RouteGuards'
import { AppLayout } from './components/AppLayout'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'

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
        children: [{ path: '/', element: <HomePage /> }],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

export default function App({ authService }: { authService: AuthService }) {
  return (
    <AuthProvider service={authService}>
      <RouterProvider router={router} />
    </AuthProvider>
  )
}
