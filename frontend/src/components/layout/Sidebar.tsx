import { NavLink } from 'react-router'
import {
  LayoutDashboard, ShoppingCart, Package, Boxes,
  UtensilsCrossed, MonitorSmartphone, BookOpen, Users, Settings,
  LogOut, Store,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { useAuthStore } from '@/features/auth/authStore'

const nav = [
  { to: '/pos',        icon: ShoppingCart,      label: 'Venta'         },
  { to: '/dashboard',  icon: LayoutDashboard,   label: 'Dashboard'     },
  { to: '/catalog',    icon: Package,           label: 'Catálogo'      },
  { to: '/inventory',  icon: Boxes,             label: 'Inventario'    },
  { to: '/tables',     icon: UtensilsCrossed,   label: 'Mesas'         },
  { to: '/kds',        icon: MonitorSmartphone, label: 'Cocina'        },
  { to: '/accounting', icon: BookOpen,          label: 'Contabilidad'  },
  { to: '/users',      icon: Users,             label: 'Usuarios'      },
  { to: '/settings',   icon: Settings,          label: 'Configuración' },
]

export function Sidebar() {
  const { user, logout } = useAuthStore()

  return (
    <aside className="flex h-full w-[--spacing-sidebar] flex-col border-r border-line bg-card">

      {/* Logo */}
      <div className="flex h-16 items-center gap-3 border-b border-line px-5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-action shadow-raised">
          <Store className="size-4 text-white" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-small-13 font-semibold text-fg leading-none">
            {user?.tenantName ?? 'Mi Negocio'}
          </p>
          <p className="text-micro-12 text-fg-tertiary">Sistema POS</p>
        </div>
      </div>

      {/* Navegación */}
      <nav className="flex flex-1 flex-col gap-0.5 p-3">
        {nav.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => cn(
              'relative flex items-center gap-3 rounded-md px-3 py-2.5 text-body-14 font-medium transition-all',
              isActive
                ? 'bg-brand-50 text-brand-700'
                : 'text-fg-secondary hover:bg-subtle hover:text-fg',
            )}
          >
            {({ isActive }) => (
              <>
                {/* Indicador izquierdo */}
                <span
                  className={cn(
                    'absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full transition-all',
                    isActive ? 'bg-brand-600' : 'bg-transparent',
                  )}
                />
                <Icon className={cn(
                  'size-4 shrink-0 transition-colors',
                  isActive ? 'text-brand-600' : 'text-current',
                )} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Usuario + Logout */}
      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 rounded-md px-3 py-2.5 hover:bg-subtle transition-colors">
          {/* Avatar con inicial */}
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-small-13 font-semibold text-brand-700">
            {user?.name?.[0]?.toUpperCase() ?? '?'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-small-13 font-medium text-fg leading-tight">{user?.name}</p>
            <p className="text-micro-12 text-fg-tertiary leading-tight">Propietario</p>
          </div>
          <button
            onClick={logout}
            className="shrink-0 rounded-sm p-1.5 text-fg-tertiary hover:bg-selected hover:text-fg transition-colors"
            title="Cerrar sesión"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </aside>
  )
}
