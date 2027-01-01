import { jsx as _jsx } from "react/jsx-runtime";
import { cn } from '@/lib/cn';
const sizes = { sm: 'size-4', md: 'size-6', lg: 'size-8' };
export function Spinner({ className, size = 'md' }) {
    return (_jsx("span", { "aria-label": "Cargando\u2026", className: cn('animate-spin rounded-full border-2 border-current border-r-transparent', sizes[size], className) }));
}
