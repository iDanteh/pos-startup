import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Outlet, useLocation } from 'react-router';
import { Sidebar } from './Sidebar';
/**
 * Shell principal de la app.
 * La pantalla /pos no usa el sidebar — tiene su propio layout full-screen dark.
 */
export function AppShell() {
    const { pathname } = useLocation();
    const isPos = pathname === '/pos';
    if (isPos) {
        // El POS es full-screen, sin sidebar
        return _jsx(Outlet, {});
    }
    return (_jsxs("div", { className: "flex h-screen overflow-hidden bg-shell", children: [_jsx(Sidebar, {}), _jsx("main", { className: "flex-1 overflow-y-auto", children: _jsx(Outlet, {}) })] }));
}
