import { Navigate, Outlet } from 'react-router'
import { useAuthStore } from '@/features/auth/authStore'

/** Redirige a /login si no hay token en localStorage */
export function ProtectedRoute() {
  const token = localStorage.getItem('pos_token')
  const user  = useAuthStore(s => s.user)

  if (!token || !user) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}
