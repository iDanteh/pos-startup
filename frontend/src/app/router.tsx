import { createBrowserRouter, Navigate } from 'react-router'
import { AppShell }          from '@/components/layout/AppShell'
import { LoginPage }         from '@/features/auth/LoginPage'
import { RegisterPage }      from '@/features/auth/RegisterPage'
import { PosPage }           from '@/features/pos/PosPage'
import { DashboardPage }     from '@/features/dashboard/DashboardPage'
import { CatalogPage }       from '@/features/catalog/CatalogPage'
import { CatalogImportPage } from '@/features/catalog/CatalogImportPage'
import { InventoryPage }     from '@/features/inventory/InventoryPage'
import { TablesPage }        from '@/features/restaurant/TablesPage'
import { KdsPage }           from '@/features/restaurant/KdsPage'
import { AccountingPage }    from '@/features/accounting/AccountingPage'
import { UsersPage }         from '@/features/users/UsersPage'
import { SettingsPage }      from '@/features/settings/SettingsPage'
import { ProtectedRoute }    from './ProtectedRoute'
import { AdminLoginPage }    from '@/features/admin/AdminLoginPage'
import { AdminPage }         from '@/features/admin/AdminPage'

export const router = createBrowserRouter([
  {
    path:    '/login',
    element: <LoginPage />,
  },
  {
    path:    '/register',
    element: <RegisterPage />,
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/pos" replace /> },
          { path: '/pos',       element: <PosPage />       },
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/catalog',        element: <CatalogPage />        },
          { path: '/catalog/import', element: <CatalogImportPage /> },
          { path: '/inventory', element: <InventoryPage /> },
          { path: '/tables',     element: <TablesPage />     },
          { path: '/kds',        element: <KdsPage />        },
          { path: '/accounting', element: <AccountingPage /> },
          { path: '/users',      element: <UsersPage />      },
          { path: '/settings',   element: <SettingsPage />   },
        ],
      },
    ],
  },
  {
    path:    '/admin/login',
    element: <AdminLoginPage />,
  },
  {
    path:    '/admin',
    element: <AdminPage />,
  },
  { path: '*', element: <Navigate to="/pos" replace /> },
])
