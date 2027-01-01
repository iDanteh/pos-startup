import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { X, Banknote, CreditCard, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Field } from '@/components/ui/Field';
import { cn } from '@/lib/cn';
import { formatMXN } from '@/lib/format';
const methods = [
    { id: 'CASH', label: 'Efectivo', icon: _jsx(Banknote, { className: "size-5" }) },
    { id: 'CARD_DEBIT', label: 'Débito', icon: _jsx(CreditCard, { className: "size-5" }) },
    { id: 'CARD_CREDIT', label: 'Crédito', icon: _jsx(CreditCard, { className: "size-5" }) },
    { id: 'TRANSFER', label: 'Transferencia', icon: _jsx(Smartphone, { className: "size-5" }) },
];
export function PaymentModal({ total, onPay, onClose }) {
    const [method, setMethod] = useState('CASH');
    const [cashTendered, setCashTendered] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const tendered = parseFloat(cashTendered) || 0;
    const change = method === 'CASH' ? Math.max(0, tendered - total) : 0;
    const canPay = method !== 'CASH' || tendered >= total;
    async function handlePay() {
        setError('');
        setLoading(true);
        try {
            await onPay(method, total, method === 'CASH' ? tendered || total : undefined);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : 'Error al procesar pago');
        }
        finally {
            setLoading(false);
        }
    }
    return (_jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4", children: _jsxs("div", { className: "w-full max-w-sm rounded-24 bg-pos-surface border border-pos-border shadow-modal p-6 space-y-5", children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsx("h2", { className: "text-heading-24 font-semibold text-pos-fg", children: "Cobrar" }), _jsx("button", { onClick: onClose, className: "rounded-full p-2 text-pos-fg-2 hover:bg-pos-surface-2 transition-colors", children: _jsx(X, { className: "size-5" }) })] }), _jsxs("div", { className: "rounded-16 bg-pos-surface-2 p-4 text-center", children: [_jsx("p", { className: "text-small-13 text-pos-fg-2", children: "Total a cobrar" }), _jsx("p", { className: "font-mono text-numbers-44 font-semibold text-pos-accent tabular", children: formatMXN(total) })] }), _jsx("div", { className: "grid grid-cols-2 gap-2", children: methods.map(m => (_jsxs("button", { onClick: () => setMethod(m.id), className: cn('flex items-center gap-2 rounded-16 border p-3 text-small-13 font-medium transition-all', method === m.id
                            ? 'border-pos-accent bg-lime-900/30 text-pos-accent'
                            : 'border-pos-border text-pos-fg-2 hover:border-pos-fg-2 hover:text-pos-fg'), children: [m.icon, m.label] }, m.id))) }), method === 'CASH' && (_jsxs(Field, { label: "Efectivo recibido", children: [_jsx(Input, { type: "number", placeholder: formatMXN(total), value: cashTendered, onChange: e => setCashTendered(e.target.value), className: "bg-pos-surface-2 border-pos-border text-pos-fg placeholder:text-pos-fg-2", autoFocus: true }), tendered >= total && (_jsxs("div", { className: "mt-2 flex justify-between rounded-12 bg-success-tint/20 px-3 py-2", children: [_jsx("span", { className: "text-small-13 text-pos-fg-2", children: "Cambio" }), _jsx("span", { className: "font-mono text-body-15 font-semibold text-success-solid tabular", children: formatMXN(change) })] }))] })), error && (_jsx("p", { className: "rounded-12 bg-danger-tint/20 px-3 py-2 text-small-13 text-danger-text border border-danger-border/30", children: error })), _jsx(Button, { onClick: handlePay, loading: loading, disabled: !canPay, variant: "accent", size: "xl", fullWidth: true, children: "Confirmar pago" })] }) }));
}
