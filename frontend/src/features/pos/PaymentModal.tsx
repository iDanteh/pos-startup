import { useState } from 'react'
import { X, Banknote, CreditCard, ArrowLeftRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { cn }     from '@/lib/cn'
import { formatMXN } from '@/lib/format'

type Method = 'CASH' | 'CARD_CREDIT' | 'CARD_DEBIT' | 'TRANSFER'

const methods: { id: Method; label: string; icon: React.ReactNode }[] = [
  { id: 'CASH',        label: 'Efectivo',      icon: <Banknote       className="size-5" /> },
  { id: 'CARD_DEBIT',  label: 'Débito',        icon: <CreditCard     className="size-5" /> },
  { id: 'CARD_CREDIT', label: 'Crédito',       icon: <CreditCard     className="size-5" /> },
  { id: 'TRANSFER',    label: 'Transferencia', icon: <ArrowLeftRight className="size-5" /> },
]

const DENOMINATIONS = [50, 100, 200, 500]

interface PaymentModalProps {
  total:   number
  onPay:   (method: Method, amount: number, cashTendered?: number) => Promise<void>
  onClose: () => void
}

export function PaymentModal({ total, onPay, onClose }: PaymentModalProps) {
  const [method,       setMethod]       = useState<Method>('CASH')
  const [cashTendered, setCashTendered] = useState('')
  const [loading,      setLoading]      = useState(false)
  const [error,        setError]        = useState('')

  const tendered = parseFloat(cashTendered) || 0
  const change   = method === 'CASH' ? Math.max(0, tendered - total) : 0
  const canPay   = method !== 'CASH' || tendered >= total

  async function handlePay() {
    setError('')
    setLoading(true)
    try {
      await onPay(method, total, method === 'CASH' ? tendered || total : undefined)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al procesar pago')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-[540px] rounded-2xl bg-pos-surface border border-pos-border shadow-pos-modal space-y-5 overflow-hidden p-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-heading-20 font-semibold text-pos-fg tracking-tight">Cobrar</h2>
          <button
            onClick={onClose}
            className="flex size-8 items-center justify-center rounded-full text-pos-fg-2 hover:bg-pos-surface-2 transition-colors"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Total a cobrar */}
        <div className="rounded-lg bg-pos-surface-2 p-4 text-center border border-pos-border">
          <p className="text-micro-12 text-pos-fg-2 uppercase tracking-wide">Total a cobrar</p>
          <p className="font-mono text-display-44 font-semibold text-pos-accent tabular leading-tight mt-1">
            {formatMXN(total)}
          </p>
        </div>

        {/* Selector de método */}
        <div className="grid grid-cols-2 gap-2">
          {methods.map(m => (
            <button
              key={m.id}
              onClick={() => setMethod(m.id)}
              className={cn(
                'flex items-center gap-2.5 rounded-lg border p-3.5 text-small-13 font-medium transition-all',
                method === m.id
                  ? 'bg-pos-accent-dim text-pos-accent border-pos-accent/40'
                  : 'border-pos-border text-pos-fg-2 hover:border-pos-fg-2/60 hover:bg-pos-surface-2 hover:text-pos-fg',
              )}
            >
              {m.icon}
              {m.label}
            </button>
          ))}
        </div>

        {/* Efectivo recibido + cambio */}
        {method === 'CASH' && (
          <div className="space-y-3">
            <div>
              <label className="mb-1.5 block text-small-13 text-pos-fg-2">
                Efectivo recibido
              </label>
              <input
                type="number"
                placeholder={String(Math.ceil(total))}
                value={cashTendered}
                onChange={e => setCashTendered(e.target.value)}
                autoFocus
                className="h-12 w-full rounded-md border border-pos-border bg-pos-surface-2 px-3.5 text-body-14 text-pos-fg placeholder:text-pos-fg-2 outline-none focus:border-pos-accent transition-colors"
              />
            </div>

            {/* Denominaciones rápidas */}
            <div className="flex gap-2">
              {DENOMINATIONS.map(d => (
                <button
                  key={d}
                  onClick={() => setCashTendered(String(d))}
                  className="flex-1 rounded-sm border border-pos-border bg-pos-surface-2 py-2 text-small-13 font-medium text-pos-fg-2 hover:border-pos-accent/40 hover:text-pos-fg transition-colors"
                >
                  ${d}
                </button>
              ))}
            </div>

            {/* Cambio — siempre visible */}
            <div className={cn(
              'flex items-center justify-between rounded-md px-4 py-3.5 transition-colors',
              tendered >= total && tendered > 0
                ? 'bg-success-solid/10 border border-success-border/30'
                : 'bg-pos-surface-2',
            )}>
              <span className="text-small-13 text-pos-fg-2">Cambio</span>
              <span className={cn(
                'font-mono text-heading-24 font-bold tabular',
                tendered >= total && tendered > 0 ? 'text-success-solid' : 'text-pos-fg-2',
              )}>
                {formatMXN(change)}
              </span>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-md bg-danger-tint/20 px-3.5 py-3 border border-danger-border/30">
            <p className="text-small-13 text-danger-text">{error}</p>
          </div>
        )}

        {/* CTA */}
        <Button
          onClick={handlePay}
          loading={loading}
          disabled={!canPay}
          variant="primary"
          size="xl"
          fullWidth
        >
          {loading ? 'Procesando…' : 'Confirmar pago'}
        </Button>
      </div>
    </div>
  )
}
