import { cn } from '@/lib/cn'

type Variant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'accent'

const variants: Record<Variant, string> = {
  default: 'bg-selected    text-fg-secondary',
  success: 'bg-success-tint text-success-text',
  warning: 'bg-warning-tint text-warning-text',
  danger:  'bg-danger-tint  text-danger-text',
  info:    'bg-info-tint    text-info-text',
  accent:  'bg-lime-100     text-lime-700',
}

interface BadgeProps {
  variant?:  Variant
  children:  React.ReactNode
  className?: string
}

export function Badge({ variant = 'default', children, className }: BadgeProps) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-small-12 font-medium',
      variants[variant],
      className,
    )}>
      {children}
    </span>
  )
}
