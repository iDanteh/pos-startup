import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { NavLink } from 'react-router';
import { LayoutDashboard, ShoppingCart, Package, Boxes, LogOut, Store, } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/features/auth/authStore';
const nav = [
    { to: '/pos', icon: ShoppingCart, label: 'Venta' },
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/catalog', icon: Package, label: 'Catálogo' },
    { to: '/inventory', icon: Boxes, label: 'Inventario' },
];
export function Sidebar() {
    const { user, logout } = useAuthStore();
    return (_jsxs("aside", { className: "flex h-full w-[--spacing-sidebar] flex-col border-r border-line bg-card", children: [_jsxs("div", { className: "flex h-16 items-center gap-2.5 border-b border-line px-5", children: [_jsx("div", { className: "flex size-8 items-center justify-center rounded-12 bg-neutral-900", children: _jsx(Store, { className: "size-4 text-accent" }) }), _jsxs("div", { className: "min-w-0", children: [_jsx("p", { className: "truncate text-small-13 font-semibold text-fg leading-none", children: user?.tenantName ?? 'POS' }), _jsx("p", { className: "text-small-12 text-fg-tertiary", children: "Sistema POS" })] })] }), _jsx("nav", { className: "flex flex-1 flex-col gap-0.5 p-3", children: nav.map(({ to, icon: Icon, label }) => (_jsxs(NavLink, { to: to, className: ({ isActive }) => cn('flex items-center gap-3 rounded-12 px-3 py-2.5 text-body-14 font-medium transition-colors', isActive
                        ? 'bg-selected text-fg'
                        : 'text-fg-secondary hover:bg-subtle hover:text-fg'), children: [_jsx(Icon, { className: "size-4 shrink-0" }), label] }, to))) }), _jsx("div", { className: "border-t border-line p-3", children: _jsxs("div", { className: "flex items-center gap-3 rounded-12 px-3 py-2", children: [_jsx("div", { className: "flex size-7 items-center justify-center rounded-full bg-lime-100 text-small-12 font-semibold text-lime-700", children: user?.name?.[0]?.toUpperCase() ?? '?' }), _jsxs("div", { className: "min-w-0 flex-1", children: [_jsx("p", { className: "truncate text-small-13 font-medium text-fg leading-none", children: user?.name }), _jsx("p", { className: "text-small-12 text-fg-tertiary", children: "OWNER" })] }), _jsx("button", { onClick: logout, className: "rounded-6 p-1.5 text-fg-tertiary hover:bg-selected hover:text-fg transition-colors", title: "Cerrar sesi\u00F3n", children: _jsx(LogOut, { className: "size-4" }) })] }) })] }));
}
