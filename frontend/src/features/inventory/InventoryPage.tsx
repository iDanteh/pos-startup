import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Boxes } from 'lucide-react'
import { listStock, listWarehouses, adjustStock } from '@/api/inventory'
import { Card }    from '@/components/ui/Card'
import { Button }  from '@/components/ui/Button'
import { Input }   from '@/components/ui/Input'
import { Field }   from '@/components/ui/Field'
import { Spinner } from '@/components/ui/Spinner'
import { formatDateTime } from '@/lib/format'

export function InventoryPage() {
  const qc = useQueryClient()
  const [belowMin, setBelowMin] = useState(false)

  // Drawer de ajuste
  const [adjustTarget, setAdjustTarget] = useState<{ productId: string; warehouseId: string; name: string; current: number } | null>(null)
  const [newQty,  setNewQty]  = useState('')
  const [notes,   setNotes]   = useState('')
  const [adjError, setAdjError] = useState('')

  const { data: warehousesData = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn:  listWarehouses,
  })
  const defaultWh = warehousesData.find(w => w.isDefault)

  const { data, isLoading } = useQuery({
    queryKey: ['stock', belowMin],
    queryFn:  () => listStock(undefined, belowMin || undefined),
    refetchInterval: 60_000,
  })
  const stock = data?.items ?? []

  const adjustMut = useMutation({
    mutationFn: adjustStock,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stock'] })
      setAdjustTarget(null)
      setNewQty('')
      setNotes('')
      setAdjError('')
    },
    onError: (err: Error) => setAdjError(err.message),
  })

  function openAdjust(item: typeof stock[0]) {
    setAdjustTarget({ productId: item.productId, warehouseId: item.warehouseId, name: item.productName, current: item.quantity })
    setNewQty(String(item.quantity))
    setNotes('')
    setAdjError('')
  }

  async function handleAdjust() {
    if (!adjustTarget) return
    const qty = parseFloat(newQty)
    if (isNaN(qty) || qty < 0) { setAdjError('Cantidad inválida'); return }
    adjustMut.mutate({ productId: adjustTarget.productId, warehouseId: adjustTarget.warehouseId, newQuantity: qty, notes })
  }

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-heading-24 font-semibold text-fg">Inventario</h1>
          <p className="text-body-14 text-fg-secondary">
            {defaultWh?.name ?? '…'} · {data?.total ?? '…'} productos
          </p>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={belowMin}
            onChange={e => setBelowMin(e.target.checked)}
            className="size-4 rounded"
          />
          <span className="text-small-13 text-fg-secondary">Solo bajo mínimo</span>
        </label>
      </div>

      <Card padding="none">
        <div className="grid grid-cols-[2fr_1fr_1fr_1fr_100px] gap-4 border-b border-line px-5 h-10 items-center bg-subtle text-micro-12 font-semibold text-fg-tertiary uppercase tracking-wide">
          <span>Producto</span>
          <span>Almacén</span>
          <span>Stock</span>
          <span>Última actualización</span>
          <span></span>
        </div>

        {isLoading
          ? <div className="flex justify-center py-12"><Spinner size="lg" /></div>
          : stock.length === 0
            ? (
              <div className="flex flex-col items-center gap-2 py-12 text-fg-tertiary">
                <Boxes className="size-8" />
                <p className="text-body-14">{belowMin ? 'Sin alertas de stock' : 'Sin productos rastreados'}</p>
              </div>
            )
            : stock.map(item => (
              <div key={`${item.productId}-${item.warehouseId}`} className="grid grid-cols-[2fr_1fr_1fr_1fr_100px] gap-4 items-center border-b border-line px-5 h-[52px] last:border-0 hover:bg-subtle transition-colors">
                <div className="min-w-0">
                  <p className="truncate text-body-14 font-medium text-fg">{item.productName}</p>
                  <p className="text-micro-12 text-fg-tertiary">{item.sku ?? item.barcode ?? '—'}</p>
                </div>
                <p className="text-small-13 text-fg-secondary">{item.warehouseName}</p>
                <div className="flex items-center gap-2">
                  <span className={`font-mono text-body-14 font-semibold tabular ${item.belowMinimum ? 'text-danger-text' : 'text-fg'}`}>
                    {item.quantity}
                  </span>
                  {item.belowMinimum && (
                    <AlertTriangle className="size-3.5 text-warning-solid" />
                  )}
                  {item.minStock != null && (
                    <span className="text-micro-12 text-fg-tertiary">/ mín {item.minStock}</span>
                  )}
                </div>
                <p className="text-micro-12 text-fg-tertiary">
                  {item.updatedAt ? formatDateTime(item.updatedAt) : '—'}
                </p>
                <Button variant="secondary" size="sm" onClick={() => openAdjust(item)}>
                  Ajustar
                </Button>
              </div>
            ))
        }
      </Card>

      {/* Drawer de ajuste (inline simple) */}
      {adjustTarget && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="w-full max-w-sm rounded-2xl bg-card border border-line shadow-modal p-6 space-y-4">
            <h2 className="text-heading-20 font-semibold text-fg">Ajustar stock</h2>
            <p className="text-body-14 text-fg-secondary">{adjustTarget.name}</p>
            <p className="text-small-13 text-fg-tertiary">Stock actual: <span className="font-mono font-semibold text-fg">{adjustTarget.current}</span></p>

            <Field label="Nueva cantidad" required>
              <Input
                type="number"
                min="0"
                step="0.001"
                value={newQty}
                onChange={e => setNewQty(e.target.value)}
                autoFocus
                error={!!adjError}
              />
            </Field>
            <Field label="Motivo (opcional)">
              <Input
                type="text"
                placeholder="Conteo físico, merma…"
                value={notes}
                onChange={e => setNotes(e.target.value)}
              />
            </Field>

            {adjError && (
              <p className="text-micro-12 text-danger-text">{adjError}</p>
            )}

            <div className="flex gap-3 pt-2">
              <Button variant="secondary" fullWidth onClick={() => setAdjustTarget(null)}>Cancelar</Button>
              <Button variant="primary" fullWidth loading={adjustMut.isPending} onClick={handleAdjust}>
                Confirmar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
