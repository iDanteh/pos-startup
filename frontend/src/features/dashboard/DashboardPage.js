import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useQuery } from '@tanstack/react-query';
import { TrendingUp, ShoppingCart, Package, AlertTriangle } from 'lucide-react';
import { listSales } from '@/api/sales';
import { listStock } from '@/api/inventory';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { formatMXN, formatDateTime } from '@/lib/format';
export function DashboardPage() {
    const { data: salesData, isLoading: salesLoading } = useQuery({
        queryKey: ['sales-today'],
        queryFn: () => listSales(undefined, 1),
        refetchInterval: 30_000, // actualiza cada 30s
    });
    const { data: stockData } = useQuery({
        queryKey: ['stock-alerts'],
        queryFn: () => listStock(undefined, true),
    });
    const sales = salesData?.items ?? [];
    const totalHoy = sales.reduce((s, v) => s + v.total, 0);
    const ticketProm = sales.length ? totalHoy / sales.length : 0;
    const alertCount = stockData?.total ?? 0;
    return (_jsxs("div", { className: "p-6 space-y-6", children: [_jsxs("div", { children: [_jsx("h1", { className: "text-heading-28 font-semibold text-fg", children: "Dashboard" }), _jsx("p", { className: "text-body-14 text-fg-secondary", children: "Resumen del d\u00EDa" })] }), _jsxs("div", { className: "grid grid-cols-2 gap-4 lg:grid-cols-4", children: [_jsx(KpiCard, { icon: _jsx(TrendingUp, { className: "size-5" }), label: "Ventas hoy", value: formatMXN(totalHoy), loading: salesLoading, variant: "success" }), _jsx(KpiCard, { icon: _jsx(ShoppingCart, { className: "size-5" }), label: "Transacciones", value: String(sales.length), loading: salesLoading }), _jsx(KpiCard, { icon: _jsx(TrendingUp, { className: "size-5" }), label: "Ticket promedio", value: formatMXN(ticketProm), loading: salesLoading }), _jsx(KpiCard, { icon: _jsx(AlertTriangle, { className: "size-5" }), label: "Alertas de stock", value: String(alertCount), variant: alertCount > 0 ? 'warning' : 'default' })] }), _jsxs(Card, { padding: "none", children: [_jsxs("div", { className: "flex items-center justify-between border-b border-line px-5 py-4", children: [_jsx("h2", { className: "text-body-15 font-semibold text-fg", children: "Ventas recientes" }), salesLoading && _jsx(Spinner, { size: "sm" })] }), sales.length === 0 && !salesLoading
                        ? (_jsxs("div", { className: "flex flex-col items-center gap-2 py-12 text-fg-tertiary", children: [_jsx(Package, { className: "size-8" }), _jsx("p", { className: "text-body-14", children: "Sin ventas hoy" })] }))
                        : (_jsx("div", { className: "divide-y divide-line", children: sales.slice(0, 10).map(sale => (_jsxs("div", { className: "flex items-center justify-between px-5 py-3", children: [_jsxs("div", { children: [_jsx("p", { className: "text-small-13 font-medium text-fg", children: sale.cashierName }), _jsx("p", { className: "text-small-12 text-fg-secondary", children: formatDateTime(sale.createdAt) })] }), _jsxs("div", { className: "text-right", children: [_jsx("p", { className: "font-mono text-body-14 font-semibold text-fg tabular", children: formatMXN(sale.total) }), _jsx(Badge, { variant: sale.status === 'VOIDED' ? 'danger' : 'success', className: "text-small-12", children: sale.status === 'VOIDED' ? 'Anulada' : 'Cerrada' })] })] }, sale.id))) }))] })] }));
}
function KpiCard({ icon, label, value, loading, variant = 'default' }) {
    const colors = {
        default: 'bg-selected text-fg-secondary',
        success: 'bg-success-tint text-success-text',
        warning: 'bg-warning-tint text-warning-text',
    };
    return (_jsxs(Card, { className: "space-y-3", children: [_jsx("div", { className: `inline-flex rounded-12 p-2.5 ${colors[variant]}`, children: icon }), _jsxs("div", { children: [_jsx("p", { className: "text-small-13 text-fg-secondary", children: label }), loading
                        ? _jsx(Spinner, { size: "sm", className: "mt-1" })
                        : _jsx("p", { className: "font-mono text-heading-24 font-semibold text-fg tabular", children: value })] })] }));
}
