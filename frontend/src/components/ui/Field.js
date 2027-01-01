import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { cn } from '@/lib/cn';
export function Field({ label, error, hint, required, children, className }) {
    return (_jsxs("div", { className: cn('flex flex-col gap-1.5', className), children: [_jsxs("label", { className: "text-small-13 font-medium text-fg", children: [label, required && _jsx("span", { className: "ml-1 text-danger-solid", children: "*" })] }), children, error && _jsx("p", { className: "text-small-12 text-danger-text", children: error }), hint && !error && _jsx("p", { className: "text-small-12 text-fg-tertiary", children: hint })] }));
}
