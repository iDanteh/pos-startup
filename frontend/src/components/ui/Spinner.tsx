import { cn } from '@/lib/cn'

interface SpinnerProps { className?: string; size?: 'sm' | 'md' | 'lg' }

const sizes = { sm: 'size-4', md: 'size-6', lg: 'size-8' }

export function Spinner({ className, size = 'md' }: SpinnerProps) {
  return (
    <span
      aria-label="Cargando…"
      className={cn(
        'animate-spin rounded-full border-2 border-current border-r-transparent',
        sizes[size],
        className,
      )}
    />
  )
}
