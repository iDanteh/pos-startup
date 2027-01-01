import type { InputHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean
}

export function Input({ error, className, ...props }: InputProps) {
  return (
    <input
      className={cn(
        'h-11 w-full rounded-12 border bg-card px-3.5 text-body-15 text-fg',
        'placeholder:text-fg-tertiary',
        'transition-colors',
        error
          ? 'border-danger-solid focus:shadow-focus-error'
          : 'border-line hover:border-neutral-300 focus:border-info-solid focus:shadow-focus-soft',
        'outline-none',
        className,
      )}
      {...props}
    />
  )
}
