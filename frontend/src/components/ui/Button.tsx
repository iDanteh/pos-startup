import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

type Variant = 'primary' | 'secondary' | 'accent' | 'danger' | 'ghost'
type Size    = 'sm' | 'md' | 'lg' | 'xl'

const variants: Record<Variant, string> = {
  primary:   'bg-action text-white hover:bg-neutral-700 active:bg-neutral-800',
  secondary: 'bg-card text-fg border border-line hover:bg-subtle',
  accent:    'bg-accent text-neutral-900 hover:bg-lime-200 active:bg-lime-100',
  danger:    'bg-danger-solid text-white hover:bg-danger-text',
  ghost:     'text-fg-secondary hover:bg-selected hover:text-fg',
}

const sizes: Record<Size, string> = {
  sm:  'h-9  px-3.5 text-small-13 font-medium  gap-1.5',
  md:  'h-11 px-5   text-body-15  font-semibold gap-2',
  lg:  'h-12 px-6   text-body-15  font-semibold gap-2',
  /** 56px — botones touch del POS */
  xl:  'h-14 px-8   text-body-16  font-semibold gap-2',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?:    Size
  loading?: boolean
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
        'inline-flex items-center justify-center rounded-full whitespace-nowrap transition-colors select-none',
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
