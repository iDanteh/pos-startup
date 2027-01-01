import { cn } from '@/lib/cn'

interface CardProps {
  children:   React.ReactNode
  className?: string
  padding?:   'none' | 'sm' | 'md' | 'lg'
  onClick?:   () => void
}

const paddings = {
  none: '',
  sm:   'p-4',
  md:   'p-5',
  lg:   'p-6',
}

export function Card({ children, className, padding = 'md', onClick }: CardProps) {
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
      className={cn(
        'rounded-20 bg-card shadow-subtle border border-line',
        paddings[padding],
        onClick && 'cursor-pointer hover:border-neutral-200 hover:shadow-raised-8 transition-all',
        className,
      )}
    >
      {children}
    </div>
  )
}
