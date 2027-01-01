import { useState } from 'react'
import { X, Banknote, CreditCard, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input }  from '@/components/ui/Input'
import { Field }  from '@/components/ui/Field'
import { cn }     from '@/lib/cn'
import { formatMXN } from '@/lib/format'

type Method = 'CASH' | 'CARD_CREDIT' | 'CARD_DEBIT' | 'TRANSFER'

const methods: { id: Method; label: string; icon: React.ReactNode }[] = [
  { id: 'CASH',        label: 'Efectivo',     icon: <Banknote   className="size-5" /> },
  { id: 'CARD_DEBIT',  label: 'Débito',       icon: <CreditCard className="size-5" /> },
  { id: 'CARD_CREDIT', label: 'Crédito',      icon: <CreditCard className="size-5" /> },
  { id: 'TRANSFER',    label: 'Transferencia', icon: <Smartphone className="size-5" /> },
]

interface PaymentModalProps {
  total:    number
  onPay:    (method: Method, amount: number, cashTendered?: number) => Promise<void>
  onClose:  () => void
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-24 bg-pos-surface border border-pos-border shadow-modal p-6 space-y-5">

        <div className="flex items-center justify-between">
          <h2 className="text-heading-24 font-semibold text-pos-fg">Cobrar</h2>
          <button onClick={onClose} className="rounded-full p-2 text-pos-fg-2 hover:bg-pos-surface-2 transition-colors">
            <X className="size-5" />
          </button>
        </div>

        {/* Total */}
        <div className="rounded-16 bg-pos-surface-2 p-4 text-center">
          <p className="text-small-13 text-pos-fg-2">Total a cobrar</p>
          <p className="font-mono text-numbers-44 font-semibold text-pos-accent tabular">{formatMXN(total)}</p>
        </div>

        {/* Método */}
        <div className="grid grid-cols-2 gap-2">
          {methods.map(m => (
            <button
              key={m.id}
              onClick={() => setMethod(m.id)}
              className={cn(
                'flex items-center gap-2 rounded-16 border p-3 text-small-13 font-medium transition-all',
                method === m.id
                  ? 'border-pos-accent bg-lime-900/30 text-pos-accent'
                  : 'border-pos-border text-pos-fg-2 hover:border-pos-fg-2 hover:text-pos-fg',
              )}
            >
              {m.icon}
              {m.label}
            </button>
          ))}
        </div>

        {/* Efectivo recibido */}
        {method === 'CASH' && (
          <Field label="Efectivo recibido">
            <Input
              type="number"
              placeholder={formatMXN(total)}
              value={cashTendered}
              onChange={e => setCashTendered(e.target.value)}
              className="bg-pos-surface-2 border-pos-border text-pos-fg placeholder:text-pos-fg-2"
              autoFocus
            />
            {tendered >= total && (
              <div className="mt-2 flex justify-between rounded-12 bg-success-tint/20 px-3 py-2">
                <span className="text-small-13 text-pos-fg-2">Cambio</span>
                <span className="font-mono text-body-15 font-semibold text-success-solid tabular">{formatMXN(change)}</span>
              </div>
            )}
          </Field>
        )}

        {error && (
          <p className="rounded-12 bg-danger-tint/20 px-3 py-2 text-small-13 text-danger-text border border-danger-border/30">
            {error}
          </p>
        )}

        <Button
          onClick={handlePay}
          loading={loading}
          disabled={!canPay}
          variant="accent"
          size="xl"
          fullWidth
        >
          Confirmar pago
        </Button>
      </div>
    </div>
  )
}
