import { Outlet, useLocation } from 'react-router'
import { Sidebar } from './Sidebar'

/**
 * Shell principal de la app.
 * La pantalla /pos no usa el sidebar — tiene su propio layout full-screen dark.
 */
export function AppShell() {
  const { pathname } = useLocation()
  // Pantallas full-screen sin sidebar
  const isFullscreen = pathname === '/pos' || pathname === '/kds'

  if (isFullscreen) {
    return <Outlet />
  }

  return (
    <div className="flex h-screen overflow-hidden bg-shell">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  )
}
