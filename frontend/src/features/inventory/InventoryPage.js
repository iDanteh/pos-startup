import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Boxes } from 'lucide-react';
import { listStock, listWarehouses, adjustStock } from '@/api/inventory';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Field } from '@/components/ui/Field';
import { Spinner } from '@/components/ui/Spinner';
import { formatDateTime } from '@/lib/format';
export function InventoryPage() {
    const qc = useQueryClient();
    const [belowMin, setBelowMin] = useState(false);
    // Drawer de ajuste
    const [adjustTarget, setAdjustTarget] = useState(null);
    const [newQty, setNewQty] = useState('');
    const [notes, setNotes] = useState('');
    const [adjError, setAdjError] = useState('');
    const { data: warehousesData = [] } = useQuery({
        queryKey: ['warehouses'],
        queryFn: listWarehouses,
    });
    const defaultWh = warehousesData.find(w => w.isDefault);
    const { data, isLoading } = useQuery({
        queryKey: ['stock', belowMin],
        queryFn: () => listStock(undefined, belowMin || undefined),
        refetchInterval: 60_000,
    });
    const stock = data?.items ?? [];
    const adjustMut = useMutation({
        mutationFn: adjustStock,
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['stock'] });
            setAdjustTarget(null);
            setNewQty('');
            setNotes('');
            setAdjError('');
        },
        onError: (err) => setAdjError(err.message),
    });
    function openAdjust(item) {
        setAdjustTarget({ productId: item.productId, warehouseId: item.warehouseId, name: item.productName, current: item.quantity });
        setNewQty(String(item.quantity));
        setNotes('');
        setAdjError('');
    }
    async function handleAdjust() {
        if (!adjustTarget)
            return;
        const qty = parseFloat(newQty);
        if (isNaN(qty) || qty < 0) {
            setAdjError('Cantidad inválida');
            return;
        }
        adjustMut.mutate({ productId: adjustTarget.productId, warehouseId: adjustTarget.warehouseId, newQuantity: qty, notes });
    }
    return (_jsxs("div", { className: "p-6 space-y-5", children: [_jsxs("div", { className: "flex items-start justify-between", children: [_jsxs("div", { children: [_jsx("h1", { className: "text-heading-28 font-semibold text-fg", children: "Inventario" }), _jsxs("p", { className: "text-body-14 text-fg-secondary", children: [defaultWh?.name ?? '…', " \u00B7 ", data?.total ?? '…', " productos"] })] }), _jsxs("label", { className: "flex items-center gap-2 cursor-pointer", children: [_jsx("input", { type: "checkbox", checked: belowMin, onChange: e => setBelowMin(e.target.checked), className: "size-4 rounded" }), _jsx("span", { className: "text-small-13 text-fg-secondary", children: "Solo bajo m\u00EDnimo" })] })] }), _jsxs(Card, { padding: "none", children: [_jsxs("div", { className: "grid grid-cols-[2fr_1fr_1fr_1fr_100px] gap-4 border-b border-line px-5 py-3 text-small-12 font-medium text-fg-tertiary uppercase tracking-wide", children: [_jsx("span", { children: "Producto" }), _jsx("span", { children: "Almac\u00E9n" }), _jsx("span", { children: "Stock" }), _jsx("span", { children: "\u00DAltima actualizaci\u00F3n" }), _jsx("span", {})] }), isLoading
                        ? _jsx("div", { className: "flex justify-center py-12", children: _jsx(Spinner, { size: "lg" }) })
                        : stock.length === 0
                            ? (_jsxs("div", { className: "flex flex-col items-center gap-2 py-12 text-fg-tertiary", children: [_jsx(Boxes, { className: "size-8" }), _jsx("p", { className: "text-body-14", children: belowMin ? 'Sin alertas de stock' : 'Sin productos rastreados' })] }))
                            : stock.map(item => (_jsxs("div", { className: "grid grid-cols-[2fr_1fr_1fr_1fr_100px] gap-4 items-center border-b border-line px-5 py-3.5 last:border-0 hover:bg-subtle transition-colors", children: [_jsxs("div", { className: "min-w-0", children: [_jsx("p", { className: "truncate text-body-14 font-medium text-fg", children: item.productName }), _jsx("p", { className: "text-small-12 text-fg-tertiary", children: item.sku ?? item.barcode ?? '—' })] }), _jsx("p", { className: "text-small-13 text-fg-secondary", children: item.warehouseName }), _jsxs("div", { className: "flex items-center gap-2", children: [_jsx("span", { className: `font-mono text-body-14 font-semibold tabular ${item.belowMinimum ? 'text-danger-text' : 'text-fg'}`, children: item.quantity }), item.belowMinimum && (_jsx(AlertTriangle, { className: "size-3.5 text-warning-solid" })), item.minStock != null && (_jsxs("span", { className: "text-small-12 text-fg-tertiary", children: ["/ m\u00EDn ", item.minStock] }))] }), _jsx("p", { className: "text-small-12 text-fg-tertiary", children: item.updatedAt ? formatDateTime(item.updatedAt) : '—' }), _jsx(Button, { variant: "secondary", size: "sm", onClick: () => openAdjust(item), children: "Ajustar" })] }, `${item.productId}-${item.warehouseId}`)))] }), adjustTarget && (_jsx("div", { className: "fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center", children: _jsxs("div", { className: "w-full max-w-sm rounded-24 bg-card border border-line shadow-modal p-6 space-y-4", children: [_jsx("h2", { className: "text-heading-24 font-semibold text-fg", children: "Ajustar stock" }), _jsx("p", { className: "text-body-14 text-fg-secondary", children: adjustTarget.name }), _jsxs("p", { className: "text-small-13 text-fg-tertiary", children: ["Stock actual: ", _jsx("span", { className: "font-mono font-semibold text-fg", children: adjustTarget.current })] }), _jsx(Field, { label: "Nueva cantidad", required: true, children: _jsx(Input, { type: "number", min: "0", step: "0.001", value: newQty, onChange: e => setNewQty(e.target.value), autoFocus: true, error: !!adjError }) }), _jsx(Field, { label: "Motivo (opcional)", children: _jsx(Input, { type: "text", placeholder: "Conteo f\u00EDsico, merma\u2026", value: notes, onChange: e => setNotes(e.target.value) }) }), adjError && (_jsx("p", { className: "text-small-12 text-danger-text", children: adjError })), _jsxs("div", { className: "flex gap-3 pt-2", children: [_jsx(Button, { variant: "secondary", fullWidth: true, onClick: () => setAdjustTarget(null), children: "Cancelar" }), _jsx(Button, { variant: "primary", fullWidth: true, loading: adjustMut.isPending, onClick: handleAdjust, children: "Confirmar" })] })] }) }))] }));
}
