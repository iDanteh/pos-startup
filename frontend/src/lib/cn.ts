import { clsx, type ClassValue } from 'clsx'

/** Merge Tailwind classes safely — igual que en el Return Desk */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}
