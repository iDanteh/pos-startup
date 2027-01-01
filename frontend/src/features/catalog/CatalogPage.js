import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Package } from 'lucide-react';
import { listProducts, listCategories } from '@/api/products';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { formatMXN } from '@/lib/format';
export function CatalogPage() {
    const [search, setSearch] = useState('');
    const [activeCat, setActiveCat] = useState('all');
    const [page, setPage] = useState(1);
    const LIMIT = 20;
    const { data: categories = [] } = useQuery({
        queryKey: ['categories'],
        queryFn: listCategories,
    });
    const { data, isLoading } = useQuery({
        queryKey: ['products', search, activeCat, page],
        queryFn: () => listProducts({
            search: search || undefined,
            categoryId: activeCat !== 'all' ? activeCat : undefined,
            page,
            limit: LIMIT,
        }),
        placeholderData: prev => prev,
    });
    const products = data?.items ?? [];
    const totalPages = data ? Math.ceil(data.total / LIMIT) : 1;
    return (_jsxs("div", { className: "p-6 space-y-5", children: [_jsxs("div", { children: [_jsx("h1", { className: "text-heading-28 font-semibold text-fg", children: "Cat\u00E1logo" }), _jsxs("p", { className: "text-body-14 text-fg-secondary", children: [data?.total ?? '…', " productos"] })] }), _jsxs("div", { className: "relative", children: [_jsx(Search, { className: "absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-fg-tertiary" }), _jsx("input", { type: "search", placeholder: "Buscar por nombre, SKU o c\u00F3digo de barras\u2026", value: search, onChange: e => { setSearch(e.target.value); setPage(1); }, className: "h-11 w-full rounded-12 border border-line bg-card pl-10 pr-4 text-body-14 text-fg placeholder:text-fg-tertiary focus:border-info-solid focus:shadow-focus-soft outline-none transition-colors" })] }), _jsx("div", { className: "flex gap-2 flex-wrap", children: [{ id: 'all', name: 'Todos' }, ...categories].map(cat => (_jsx("button", { onClick: () => { setActiveCat(cat.id); setPage(1); }, className: `rounded-full border px-3 py-1 text-small-13 font-medium transition-colors ${activeCat === cat.id
                        ? 'border-neutral-900 bg-neutral-900 text-white'
                        : 'border-line bg-card text-fg-secondary hover:border-neutral-300 hover:text-fg'}`, children: cat.name }, cat.id))) }), _jsxs(Card, { padding: "none", children: [_jsxs("div", { className: "grid grid-cols-[2fr_1fr_1fr_1fr_80px] gap-4 border-b border-line px-5 py-3 text-small-12 font-medium text-fg-tertiary uppercase tracking-wide", children: [_jsx("span", { children: "Producto" }), _jsx("span", { children: "Precio" }), _jsx("span", { children: "Costo" }), _jsx("span", { children: "Margen" }), _jsx("span", { children: "Estado" })] }), isLoading
                        ? _jsx("div", { className: "flex justify-center py-12", children: _jsx(Spinner, { size: "lg" }) })
                        : products.length === 0
                            ? (_jsxs("div", { className: "flex flex-col items-center gap-2 py-12 text-fg-tertiary", children: [_jsx(Package, { className: "size-8" }), _jsx("p", { className: "text-body-14", children: "Sin resultados" })] }))
                            : products.map(p => (_jsxs("div", { className: "grid grid-cols-[2fr_1fr_1fr_1fr_80px] gap-4 items-center border-b border-line px-5 py-3.5 last:border-0 hover:bg-subtle transition-colors", children: [_jsxs("div", { className: "min-w-0", children: [_jsx("p", { className: "truncate text-body-14 font-medium text-fg", children: p.name }), _jsx("p", { className: "text-small-12 text-fg-tertiary", children: p.barcode ?? p.sku ?? '—' })] }), _jsx("p", { className: "font-mono text-body-14 text-fg tabular", children: formatMXN(p.price) }), _jsx("p", { className: "font-mono text-body-14 text-fg-secondary tabular", children: formatMXN(p.cost) }), _jsxs("p", { className: `font-mono text-body-14 tabular font-medium ${p.margin >= 30 ? 'text-success-text' : p.margin >= 15 ? 'text-warning-text' : 'text-danger-text'}`, children: [p.margin.toFixed(1), "%"] }), _jsx(Badge, { variant: p.isActive ? 'success' : 'default', children: p.isActive ? 'Activo' : 'Inactivo' })] }, p.id)))] }), totalPages > 1 && (_jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("p", { className: "text-small-13 text-fg-secondary", children: ["P\u00E1gina ", page, " de ", totalPages] }), _jsxs("div", { className: "flex gap-2", children: [_jsx("button", { disabled: page <= 1, onClick: () => setPage(p => p - 1), className: "rounded-12 border border-line bg-card px-4 py-2 text-small-13 font-medium text-fg-secondary hover:bg-subtle disabled:opacity-40 transition-colors", children: "Anterior" }), _jsx("button", { disabled: page >= totalPages, onClick: () => setPage(p => p + 1), className: "rounded-12 border border-line bg-card px-4 py-2 text-small-13 font-medium text-fg-secondary hover:bg-subtle disabled:opacity-40 transition-colors", children: "Siguiente" })] })] }))] }));
}
