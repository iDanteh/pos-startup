import { jsx as _jsx } from "react/jsx-runtime";
import { createBrowserRouter, Navigate } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { LoginPage } from '@/features/auth/LoginPage';
import { PosPage } from '@/features/pos/PosPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { CatalogPage } from '@/features/catalog/CatalogPage';
import { InventoryPage } from '@/features/inventory/InventoryPage';
import { ProtectedRoute } from './ProtectedRoute';
export const router = createBrowserRouter([
    {
        path: '/login',
        element: _jsx(LoginPage, {}),
    },
    {
        element: _jsx(ProtectedRoute, {}),
        children: [
            {
                element: _jsx(AppShell, {}),
                children: [
                    { index: true, element: _jsx(Navigate, { to: "/pos", replace: true }) },
                    { path: '/pos', element: _jsx(PosPage, {}) },
                    { path: '/dashboard', element: _jsx(DashboardPage, {}) },
                    { path: '/catalog', element: _jsx(CatalogPage, {}) },
                    { path: '/inventory', element: _jsx(InventoryPage, {}) },
                ],
            },
        ],
    },
    { path: '*', element: _jsx(Navigate, { to: "/pos", replace: true }) },
]);
