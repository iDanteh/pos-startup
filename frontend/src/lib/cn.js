import { clsx } from 'clsx';
/** Merge Tailwind classes safely — igual que en el Return Desk */
export function cn(...inputs) {
    return clsx(inputs);
}
