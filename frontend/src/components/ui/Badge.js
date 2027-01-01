import { jsx as _jsx } from "react/jsx-runtime";
import { cn } from '@/lib/cn';
const variants = {
    default: 'bg-selected    text-fg-secondary',
    success: 'bg-success-tint text-success-text',
    warning: 'bg-warning-tint text-warning-text',
    danger: 'bg-danger-tint  text-danger-text',
    info: 'bg-info-tint    text-info-text',
    accent: 'bg-lime-100     text-lime-700',
};
export function Badge({ variant = 'default', children, className }) {
    return (_jsx("span", { className: cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-small-12 font-medium', variants[variant], className), children: children }));
}
