import { cn } from '@/lib/cn'

interface FieldProps {
  label:       string
  error?:      string
  hint?:       string
  required?:   boolean
  children:    React.ReactNode
  className?:  string
}

export function Field({ label, error, hint, required, children, className }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label className="text-small-13 font-medium text-fg">
        {label}
        {required && <span className="ml-1 text-danger-solid">*</span>}
      </label>
      {children}
      {error && <p className="text-small-12 text-danger-text">{error}</p>}
      {hint && !error && <p className="text-small-12 text-fg-tertiary">{hint}</p>}
    </div>
  )
}
