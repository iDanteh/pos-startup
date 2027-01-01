import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

type Variant = 'primary' | 'secondary' | 'accent' | 'danger' | 'ghost'
type Size    = 'sm' | 'md' | 'lg' | 'xl'

const variants: Record<Variant, string> = {
  primary:   'bg-action text-white hover:bg-action-hover active:bg-brand-700',
  secondary: 'bg-card text-fg border border-line hover:bg-subtle active:bg-selected',
  accent:    'bg-success-solid text-white hover:brightness-110 active:brightness-95',
  danger:    'bg-danger-solid text-white hover:bg-danger-text',
  ghost:     'text-fg-secondary hover:bg-selected hover:text-fg active:bg-neutral-100',
}

const sizes: Record<Size, string> = {
  sm:  'h-9  px-3.5 text-small-13 font-medium  gap-1.5 rounded-sm',
  md:  'h-11 px-5   text-body-14  font-semibold gap-2   rounded-md',
  lg:  'h-12 px-6   text-body-14  font-semibold gap-2   rounded-md',
  /** 56px — botones touch del POS */
  xl:  'h-14 px-8   text-body-16  font-semibold gap-2   rounded-md',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:  Variant
  size?:     Size
  loading?:  boolean
  fullWidth?: boolean
}

export function Button({
  variant   = 'primary',
  size      = 'md',
  loading,
  disabled,
  fullWidth,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap transition-all select-none',
        loading ? 'pointer-events-none' : 'disabled:pointer-events-none disabled:opacity-40',
        fullWidth && 'w-full',
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && (
        <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
      )}
      {children}
    </button>
  )
}
