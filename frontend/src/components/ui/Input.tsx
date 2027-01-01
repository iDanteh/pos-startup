import type { InputHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean
}

export function Input({ error, className, ...props }: InputProps) {
  return (
    <input
      className={cn(
        'h-12 w-full rounded-md border bg-subtle px-4 text-body-14 text-fg',
        'placeholder:text-fg-tertiary transition-colors outline-none',
        error
          ? 'border-danger-solid focus:shadow-focus-error'
          : 'border-neutral-300 hover:border-neutral-400 focus:bg-card focus:border-focus focus:shadow-focus-soft',
        className,
      )}
      {...props}
    />
  )
}
