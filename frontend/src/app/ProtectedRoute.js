import { jsx as _jsx } from "react/jsx-runtime";
import { Navigate, Outlet } from 'react-router';
import { useAuthStore } from '@/features/auth/authStore';
/** Redirige a /login si no hay token en localStorage */
export function ProtectedRoute() {
    const token = localStorage.getItem('pos_token');
    const user = useAuthStore(s => s.user);
    if (!token || !user) {
        return _jsx(Navigate, { to: "/login", replace: true });
    }
    return _jsx(Outlet, {});
}
