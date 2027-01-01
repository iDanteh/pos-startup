import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Minus, Trash2, ShoppingBag, LogOut, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router';
import { listProducts, listCategories } from '@/api/products';
import { getCurrentSession, openSession, createSale } from '@/api/sales';
import { useAuthStore } from '@/features/auth/authStore';
import { usePosStore, calcTicketTotals } from './posStore';
import { PaymentModal } from './PaymentModal';
import { Spinner } from '@/components/ui/Spinner';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/cn';
import { formatMXN } from '@/lib/format';
export function PosPage() {
    const navigate = useNavigate();
    const qc = useQueryClient();
    const { logout } = useAuthStore();
    const pos = usePosStore();
    const [search, setSearch] = useState('');
    const [activeCat, setActiveCat] = useState('all');
    const [showPayment, setShowPayment] = useState(false);
    const [saleError, setSaleError] = useState('');
    // Cargar sesión activa
    const { data: session, isLoading: sessionLoading } = useQuery({
        queryKey: ['session', pos.terminalId],
        queryFn: () => getCurrentSession(pos.terminalId),
        retry: false,
    });
    useEffect(() => {
        if (session?.id)
            pos.setSession(session.id);
    }, [session?.id, pos]);
    // Cargar categorías
    const { data: categories = [] } = useQuery({
        queryKey: ['categories'],
        queryFn: listCategories,
    });
    // Cargar productos
    const { data: productsData, isLoading: productsLoading } = useQuery({
        queryKey: ['products', search, activeCat],
        queryFn: () => listProducts({
            search: search || undefined,
            categoryId: activeCat !== 'all' ? activeCat : undefined,
            limit: 100,
        }),
        placeholderData: prev => prev,
    });
    const products = productsData?.items ?? [];
    // Abrir sesión
    const openMut = useMutation({
        mutationFn: () => openSession(pos.terminalId, 0),
        onSuccess: ({ sessionId }) => {
            pos.setSession(sessionId);
            qc.invalidateQueries({ queryKey: ['session'] });
        },
    });
    // Crear venta
    const saleMut = useMutation({
        mutationFn: (payload) => createSale(payload),
        onSuccess: () => {
            pos.clearTicket();
            setShowPayment(false);
            setSaleError('');
            qc.invalidateQueries({ queryKey: ['session'] });
        },
        onError: (err) => setSaleError(err.message),
    });
    const { subtotal, taxAmount, total } = calcTicketTotals(pos.items);
    async function handlePay(method, amount, cashTendered) {
        if (!pos.sessionId)
            return;
        await saleMut.mutateAsync({
            cashSessionId: pos.sessionId,
            items: pos.items.map(i => ({ productId: i.productId, quantity: i.quantity })),
            payments: [{ method, amount, cashTendered }],
        });
    }
    // ── Sin sesión abierta ─────────────────────────────────────────────────
    if (!sessionLoading && !session) {
        return (_jsxs("div", { className: "pos-dark flex h-screen flex-col items-center justify-center gap-6 bg-pos-bg", children: [_jsxs("div", { className: "text-center", children: [_jsx(ShoppingBag, { className: "mx-auto mb-4 size-12 text-pos-fg-2" }), _jsx("h2", { className: "text-heading-28 font-semibold text-pos-fg", children: "Sin sesi\u00F3n abierta" }), _jsxs("p", { className: "mt-1 text-body-14 text-pos-fg-2", children: ["Terminal: ", pos.terminalId] })] }), _jsx(Button, { variant: "accent", size: "xl", loading: openMut.isPending, onClick: () => openMut.mutate(), children: "Abrir turno" }), _jsx(Button, { variant: "ghost", size: "sm", onClick: () => { logout(); navigate('/login'); }, children: "Cambiar de usuario" })] }));
    }
    // ── POS principal ──────────────────────────────────────────────────────
    return (_jsxs("div", { className: "pos-dark flex h-screen overflow-hidden bg-pos-bg", children: [_jsxs("div", { className: "flex flex-1 flex-col overflow-hidden border-r border-pos-border", children: [_jsxs("div", { className: "flex items-center gap-3 border-b border-pos-border px-4 py-3", children: [_jsx("div", { className: "flex-1", children: _jsx("input", { type: "search", placeholder: "Buscar producto o c\u00F3digo de barras\u2026", value: search, onChange: e => setSearch(e.target.value), className: "h-10 w-full rounded-12 border border-pos-border bg-pos-surface px-3.5 text-body-14 text-pos-fg placeholder:text-pos-fg-2 outline-none focus:border-pos-accent transition-colors" }) }), _jsx(Badge, { variant: "accent", className: "shrink-0", children: session?.status === 'OPEN' ? 'TURNO ABIERTO' : 'CERRADO' }), _jsx("button", { onClick: () => { logout(); navigate('/login'); }, className: "rounded-12 p-2 text-pos-fg-2 hover:bg-pos-surface hover:text-pos-fg transition-colors", title: "Salir", children: _jsx(LogOut, { className: "size-4" }) })] }), _jsxs("div", { className: "flex gap-2 overflow-x-auto border-b border-pos-border px-4 py-2.5 scrollbar-none", children: [_jsx("button", { onClick: () => setActiveCat('all'), className: cn('shrink-0 rounded-full px-3 py-1 text-small-13 font-medium transition-colors', activeCat === 'all'
                                    ? 'bg-pos-accent text-neutral-900'
                                    : 'bg-pos-surface text-pos-fg-2 hover:text-pos-fg'), children: "Todos" }), categories.map(cat => (_jsx("button", { onClick: () => setActiveCat(cat.id), className: cn('shrink-0 rounded-full px-3 py-1 text-small-13 font-medium transition-colors', activeCat === cat.id
                                    ? 'bg-pos-accent text-neutral-900'
                                    : 'bg-pos-surface text-pos-fg-2 hover:text-pos-fg'), children: cat.name }, cat.id)))] }), _jsx("div", { className: "flex-1 overflow-y-auto p-4", children: productsLoading
                            ? _jsx("div", { className: "flex h-full items-center justify-center", children: _jsx(Spinner, { size: "lg", className: "text-pos-fg-2" }) })
                            : products.length === 0
                                ? (_jsxs("div", { className: "flex h-full flex-col items-center justify-center gap-2 text-pos-fg-2", children: [_jsx(AlertCircle, { className: "size-8" }), _jsx("p", { className: "text-body-14", children: "No hay productos" })] }))
                                : (_jsx("div", { className: "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4", children: products.map(p => (_jsx(ProductCard, { product: p, onAdd: () => pos.addItem({
                                            productId: p.id,
                                            name: p.name,
                                            price: p.price,
                                            taxRate: p.taxRate,
                                            taxIncluded: p.taxIncluded,
                                        }) }, p.id))) })) })] }), _jsxs("div", { className: "flex w-80 flex-col bg-pos-surface xl:w-96", children: [_jsxs("div", { className: "flex items-center justify-between border-b border-pos-border px-4 py-3", children: [_jsxs("h2", { className: "text-body-15 font-semibold text-pos-fg", children: ["Ticket ", _jsxs("span", { className: "text-pos-fg-2", children: ["(", pos.items.length, ")"] })] }), pos.items.length > 0 && (_jsx("button", { onClick: pos.clearTicket, className: "text-small-12 text-pos-fg-2 hover:text-danger-text transition-colors", children: "Limpiar" }))] }), _jsx("div", { className: "flex-1 overflow-y-auto", children: pos.items.length === 0
                            ? (_jsxs("div", { className: "flex h-full flex-col items-center justify-center gap-2 p-6 text-pos-fg-2", children: [_jsx(ShoppingBag, { className: "size-8 opacity-40" }), _jsx("p", { className: "text-small-13 text-center", children: "Toca un producto para agregarlo al ticket" })] }))
                            : pos.items.map(item => (_jsxs("div", { className: "flex items-center gap-3 border-b border-pos-border px-4 py-3", children: [_jsxs("div", { className: "flex-1 min-w-0", children: [_jsx("p", { className: "truncate text-small-13 font-medium text-pos-fg", children: item.name }), _jsx("p", { className: "font-mono text-small-12 text-pos-fg-2 tabular", children: formatMXN(item.price) })] }), _jsxs("div", { className: "flex items-center gap-1.5 shrink-0", children: [_jsx("button", { onClick: () => pos.decrementItem(item.productId), className: "flex size-7 items-center justify-center rounded-full bg-pos-surface-2 text-pos-fg-2 hover:text-pos-fg transition-colors", children: _jsx(Minus, { className: "size-3.5" }) }), _jsx("span", { className: "w-6 text-center font-mono text-small-13 font-semibold text-pos-fg tabular", children: item.quantity }), _jsx("button", { onClick: () => pos.incrementItem(item.productId), className: "flex size-7 items-center justify-center rounded-full bg-pos-surface-2 text-pos-fg-2 hover:text-pos-fg transition-colors", children: _jsx(Plus, { className: "size-3.5" }) }), _jsx("button", { onClick: () => pos.removeItem(item.productId), className: "ml-1 flex size-7 items-center justify-center rounded-full text-pos-fg-2 hover:text-danger-text transition-colors", children: _jsx(Trash2, { className: "size-3.5" }) })] })] }, item.productId))) }), _jsxs("div", { className: "border-t border-pos-border p-4 space-y-3", children: [_jsxs("div", { className: "space-y-1.5 text-small-13", children: [_jsxs("div", { className: "flex justify-between text-pos-fg-2", children: [_jsx("span", { children: "Subtotal" }), _jsx("span", { className: "font-mono tabular", children: formatMXN(subtotal) })] }), _jsxs("div", { className: "flex justify-between text-pos-fg-2", children: [_jsx("span", { children: "IVA (16%)" }), _jsx("span", { className: "font-mono tabular", children: formatMXN(taxAmount) })] }), _jsxs("div", { className: "flex justify-between border-t border-pos-border pt-2 text-body-16 font-semibold text-pos-fg", children: [_jsx("span", { children: "Total" }), _jsx("span", { className: "font-mono tabular", children: formatMXN(total) })] })] }), saleError && (_jsx("p", { className: "rounded-12 bg-danger-tint/10 px-3 py-2 text-small-12 text-danger-text", children: saleError })), _jsxs(Button, { variant: "accent", size: "xl", fullWidth: true, disabled: pos.items.length === 0 || !pos.sessionId, onClick: () => { setSaleError(''); setShowPayment(true); }, children: ["Cobrar ", pos.items.length > 0 && formatMXN(total)] }), _jsx("button", { onClick: () => navigate('/dashboard'), className: "w-full text-center text-small-12 text-pos-fg-2 hover:text-pos-fg transition-colors py-1", children: "Ir al dashboard \u2192" })] })] }), showPayment && (_jsx(PaymentModal, { total: total, onPay: handlePay, onClose: () => setShowPayment(false) }))] }));
}
// ── Tarjeta de producto ────────────────────────────────────────────────────
function ProductCard({ product, onAdd }) {
    return (_jsxs("button", { onClick: onAdd, className: "flex flex-col rounded-16 border border-pos-border bg-pos-surface p-3 text-left transition-all hover:border-pos-accent hover:shadow-raised-8 active:scale-95", children: [_jsx("div", { className: "mb-2.5 flex h-16 items-center justify-center rounded-12 bg-pos-surface-2 text-2xl", children: "\uD83D\uDECD\uFE0F" }), _jsx("p", { className: "truncate-2 text-small-13 font-medium text-pos-fg leading-tight", children: product.name }), _jsx("p", { className: "mt-1.5 font-mono text-body-15 font-semibold text-pos-accent tabular", children: formatMXN(product.price) })] }));
}
