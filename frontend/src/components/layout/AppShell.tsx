import { Outlet, useLocation } from 'react-router'
import { Sidebar } from './Sidebar'

/**
 * Shell principal de la app.
 * /pos y /kds mantienen su tema oscuro pero comparten el sidebar de navegación.
 * overflow-hidden en el main evita doble scroll en pantallas con layout fijo.
 */
export function AppShell() {
  const { pathname } = useLocation()
  const isOperational = pathname === '/pos' || pathname === '/kds'

  return (
    <div className="flex h-screen overflow-hidden bg-shell">
      <Sidebar />
      <main className={isOperational ? 'flex-1 overflow-hidden' : 'flex-1 overflow-y-auto'}>
        <Outlet />
      </main>
    </div>
  )
}
