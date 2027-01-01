import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { X, Plus, ChefHat, CreditCard, XCircle } from 'lucide-react'
import { getOrderBill, closeOrder, type TableDto, type OrderBillDto } from '@/api/restaurant'
import { createSale } from '@/api/sales'
import { usePosStore } from '@/features/pos/posStore'
import { AddComandaModal } from './AddComandaModal'
import { PaymentModal }   from '@/features/pos/PaymentModal'
import { Button }         from '@/components/ui/Button'
import { Spinner }        from '@/components/ui/Spinner'
import { formatMXN }      from '@/lib/format'

interface OrderDrawerProps {
  table:   TableDto
  onClose: () => void
}

export function OrderDrawer({ table, onClose }: OrderDrawerProps) {
  const qc        = useQueryClient()
  const sessionId = usePosStore(s => s.sessionId)

  const [showComanda,  setShowComanda]  = useState(false)
  const [showPayment,  setShowPayment]  = useState(false)
  const [payError,     setPayError]     = useState('')
  const [sessionError, setSessionError] = useState(false)

  const orderId = table.currentOrder?.id ?? ''

  // Cargar cuenta actualizada
  const { data: bill, isLoading } = useQuery({
    queryKey: ['bill', orderId],
    queryFn:  () => getOrderBill(orderId),
    enabled:  !!orderId,
    refetchInterval: 10_000,
  })

  // Cerrar orden
  const closeMut = useMutation({
    mutationFn: () => closeOrder(orderId),
    onSuccess:  () => { qc.invalidateQueries({ queryKey: ['tables'] }); onClose() },
  })

  async function handlePay(method: string, amount: number, cashTendered?: number) {
    if (!sessionId) { setSessionError(true); return }
    if (!bill)      return

    // Crear venta con los ítems de la orden (fuente de verdad: bill)
    await createSale({
      cashSessionId: sessionId,
      items: bill.items.map(i => ({ productId: i.productId, quantity: i.quantity })),
      payments: [{ method, amount, cashTendered }],
      notes:    `Mesa ${table.number}`,
    })

    // Cerrar la orden (libera la mesa)
    await closeOrder(orderId)
    qc.invalidateQueries({ queryKey: ['tables'] })
    onClose()
  }

  function handleCobrарClick() {
    if (!sessionId) { setSessionError(true); return }
    setSessionError(false)
    setShowPayment(true)
  }

  return (
    <>
      {/* Overlay + panel slide-in */}
      <div className="fixed inset-0 z-40 flex">
        <div
          className="flex-1 bg-black/40 backdrop-blur-[2px]"
          onClick={onClose}
        />
        <div className="w-full max-w-[420px] bg-card border-l border-line h-full flex flex-col shadow-modal overflow-hidden">

          {/* Header */}
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="text-heading-20 font-semibold text-fg">Mesa {table.number}</h2>
              {table.currentOrder && (
                <p className="text-small-13 text-fg-secondary mt-0.5">
                  {table.currentOrder.guestCount} comensales
                </p>
              )}
            </div>
            <button
              onClick={onClose}
              className="flex size-8 items-center justify-center rounded-full text-fg-secondary hover:bg-subtle transition-colors"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Contenido: lista de ítems */}
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex justify-center py-16">
                <Spinner size="lg" />
              </div>
            ) : !bill || bill.items.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-16 text-fg-tertiary px-6">
                <ChefHat className="size-10 opacity-40" />
                <p className="text-body-14 text-center">Sin ítems en la orden</p>
                <p className="text-small-13 text-center leading-relaxed">
                  Envía una comanda a cocina para que aparezcan aquí
                </p>
              </div>
            ) : (
              <BillItems bill={bill} />
            )}
          </div>

          {/* Totales */}
          {bill && bill.items.length > 0 && (
            <div className="border-t border-line px-5 py-4 space-y-1.5 text-small-13">
              <div className="flex justify-between text-fg-secondary">
                <span>Subtotal</span>
                <span className="font-mono tabular">{formatMXN(bill.subtotal)}</span>
              </div>
              <div className="flex justify-between text-fg-secondary">
                <span>IVA (16%)</span>
                <span className="font-mono tabular">{formatMXN(bill.taxAmount)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-line">
                <span className="text-body-14 font-bold text-fg">Total</span>
                <span className="font-mono text-heading-20 font-bold text-fg tabular">
                  {formatMXN(bill.total)}
                </span>
              </div>
            </div>
          )}

          {/* Error: sin sesión de caja */}
          {sessionError && (
            <div className="mx-4 mb-2 flex items-start gap-2 rounded-md bg-warning-tint px-3.5 py-3 border border-warning-border/50">
              <span className="shrink-0 text-warning-solid">⚠</span>
              <p className="text-small-13 text-warning-text">
                Ve al POS y abre un turno antes de cobrar.
              </p>
            </div>
          )}

          {payError && (
            <div className="mx-4 mb-2 rounded-md bg-danger-tint/20 px-3.5 py-2.5 border border-danger-border/30">
              <p className="text-micro-12 text-danger-text">{payError}</p>
            </div>
          )}

          {/* Acciones */}
          <div className="border-t border-line p-4 space-y-2">
            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => setShowComanda(true)}
              >
                <Plus className="size-4 mr-1.5" />
                Comanda
              </Button>
              <Button
                variant="primary"
                className="flex-1"
                disabled={!bill || bill.items.length === 0}
                onClick={handleCobrарClick}
              >
                <CreditCard className="size-4 mr-1.5" />
                Cobrar
              </Button>
            </div>
            <button
              onClick={() => closeMut.mutate()}
              disabled={closeMut.isPending}
              className="flex w-full items-center justify-center gap-2 rounded-md py-2 text-small-13 font-medium text-fg-tertiary hover:text-danger-text hover:bg-danger-tint/10 transition-colors"
            >
              <XCircle className="size-3.5" />
              {closeMut.isPending ? 'Cerrando…' : 'Cerrar mesa sin cobrar'}
            </button>
          </div>
        </div>
      </div>

      {/* Modal: agregar comanda */}
      {showComanda && (
        <AddComandaModal
          orderId={orderId}
          onSuccess={() => {
            setShowComanda(false)
            qc.invalidateQueries({ queryKey: ['bill', orderId] })
            qc.invalidateQueries({ queryKey: ['tables'] })
          }}
          onClose={() => setShowComanda(false)}
        />
      )}

      {/* Modal: pago */}
      {showPayment && bill && (
        <PaymentModal
          total={bill.total}
          onPay={async (method, amount, cashTendered) => {
            try {
              setPayError('')
              await handlePay(method, amount, cashTendered)
            } catch (e: unknown) {
              setPayError(e instanceof Error ? e.message : 'Error al procesar pago')
              throw e
            }
          }}
          onClose={() => setShowPayment(false)}
        />
      )}
    </>
  )
}

// ── Lista de ítems de la cuenta ───────────────────────────────────────────────
function BillItems({ bill }: { bill: OrderBillDto }) {
  return (
    <div className="divide-y divide-line">
      {bill.items.map(item => (
        <div key={item.productId} className="flex items-center gap-3 px-5 py-3.5 min-h-[56px]">
          <div className="flex-1 min-w-0">
            <p className="truncate text-body-14 font-medium text-fg">{item.productName}</p>
            <p className="text-micro-12 text-fg-tertiary font-mono tabular">
              {item.quantity} × {formatMXN(item.unitPrice)}
            </p>
          </div>
          <p className="shrink-0 font-mono text-body-14 font-semibold text-fg tabular">
            {formatMXN(item.total)}
          </p>
        </div>
      ))}
    </div>
  )
}
