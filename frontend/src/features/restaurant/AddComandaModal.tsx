import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { X, Plus, Minus, Search, ChefHat } from 'lucide-react'
import { listProducts, type ProductDto } from '@/api/products'
import { addComanda } from '@/api/restaurant'
import { Button }   from '@/components/ui/Button'
import { Spinner }  from '@/components/ui/Spinner'
import { cn }       from '@/lib/cn'
import { formatMXN } from '@/lib/format'

interface CartItem {
  product: ProductDto
  quantity: number
  notes:   string
}

interface AddComandaModalProps {
  orderId:   string
  onSuccess: () => void
  onClose:   () => void
}

export function AddComandaModal({ orderId, onSuccess, onClose }: AddComandaModalProps) {
  const [search, setSearch] = useState('')
  const [cart,   setCart]   = useState<CartItem[]>([])

  const { data, isLoading } = useQuery({
    queryKey: ['products', search],
    queryFn:  () => listProducts({ search: search || undefined, limit: 60 }),
    placeholderData: prev => prev,
  })
  const products = data?.items ?? []

  const sendMut = useMutation({
    mutationFn: () => addComanda(
      orderId,
      cart.map(c => ({
        productId: c.product.id,
        quantity:  c.quantity,
        notes:     c.notes || undefined,
      }))
    ),
    onSuccess,
  })

  function addToCart(product: ProductDto) {
    setCart(prev => {
      const existing = prev.find(c => c.product.id === product.id)
      if (existing) return prev.map(c =>
        c.product.id === product.id ? { ...c, quantity: c.quantity + 1 } : c
      )
      return [...prev, { product, quantity: 1, notes: '' }]
    })
  }

  function changeQty(productId: string, delta: number) {
    setCart(prev => prev
      .map(c => c.product.id === productId ? { ...c, quantity: c.quantity + delta } : c)
      .filter(c => c.quantity > 0)
    )
  }

  const totalItems = cart.reduce((s, c) => s + c.quantity, 0)

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-12 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-[620px] max-h-[80vh] flex flex-col bg-card rounded-2xl border border-line shadow-modal overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-line shrink-0">
          <div className="flex items-center gap-2.5">
            <ChefHat className="size-5 text-action" />
            <h2 className="text-heading-20 font-semibold text-fg">Nueva Comanda</h2>
          </div>
          <button
            onClick={onClose}
            className="flex size-8 items-center justify-center rounded-full text-fg-secondary hover:bg-subtle transition-colors"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden min-h-0">

          {/* Panel izquierdo: productos */}
          <div className="flex-1 flex flex-col border-r border-line overflow-hidden">
            {/* Búsqueda */}
            <div className="px-4 py-3 border-b border-line shrink-0">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-fg-tertiary" />
                <input
                  type="search"
                  placeholder="Buscar producto…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="h-9 w-full rounded-md border border-line bg-subtle pl-8 pr-3 text-small-13 text-fg placeholder:text-fg-tertiary outline-none focus:bg-card focus:border-focus focus:shadow-focus-soft transition-colors"
                  autoFocus
                />
              </div>
            </div>

            {/* Grid de productos */}
            <div className="flex-1 overflow-y-auto p-3">
              {isLoading ? (
                <div className="flex justify-center py-8"><Spinner /></div>
              ) : products.length === 0 ? (
                <p className="py-8 text-center text-small-13 text-fg-tertiary">Sin resultados</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {products.map(p => {
                    const inCart = cart.find(c => c.product.id === p.id)
                    return (
                      <button
                        key={p.id}
                        onClick={() => addToCart(p)}
                        className={cn(
                          'flex flex-col items-start rounded-lg border p-3 text-left transition-all active:scale-[0.98]',
                          inCart
                            ? 'border-action/40 bg-brand-50'
                            : 'border-line bg-card hover:border-neutral-300 hover:bg-subtle',
                        )}
                      >
                        <p className="text-small-13 font-medium text-fg leading-snug line-clamp-2">{p.name}</p>
                        <p className="mt-1.5 font-mono text-micro-12 font-semibold text-action tabular">
                          {formatMXN(p.price)}
                        </p>
                        {inCart && (
                          <span className="mt-1 inline-flex size-5 items-center justify-center rounded-full bg-action text-white text-micro-12 font-bold">
                            {inCart.quantity}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Panel derecho: carrito */}
          <div className="w-52 flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-line shrink-0">
              <p className="text-small-13 font-semibold text-fg">
                Pedido
                {totalItems > 0 && (
                  <span className="ml-1.5 inline-flex size-5 items-center justify-center rounded-full bg-action text-white text-micro-12 font-bold">
                    {totalItems}
                  </span>
                )}
              </p>
            </div>

            <div className="flex-1 overflow-y-auto">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-8 px-4 text-fg-tertiary">
                  <Plus className="size-6 opacity-40" />
                  <p className="text-micro-12 text-center">Toca un producto para agregarlo</p>
                </div>
              ) : (
                <div className="divide-y divide-line">
                  {cart.map(item => (
                    <div key={item.product.id} className="px-4 py-3">
                      <p className="text-micro-12 font-medium text-fg leading-snug line-clamp-2 mb-2">
                        {item.product.name}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => changeQty(item.product.id, -1)}
                          className="flex size-7 items-center justify-center rounded bg-subtle border border-line text-fg-secondary hover:bg-selected transition-colors"
                        >
                          <Minus className="size-3" />
                        </button>
                        <span className="w-7 text-center font-mono text-small-13 font-semibold text-fg tabular">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => changeQty(item.product.id, 1)}
                          className="flex size-7 items-center justify-center rounded bg-subtle border border-line text-fg-secondary hover:bg-selected transition-colors"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-line px-5 py-4 flex gap-3 shrink-0">
          <Button variant="secondary" onClick={onClose} className="flex-1">
            Cancelar
          </Button>
          <Button
            variant="primary"
            className="flex-1"
            disabled={cart.length === 0}
            loading={sendMut.isPending}
            onClick={() => sendMut.mutate()}
          >
            <ChefHat className="size-4 mr-1.5" />
            Enviar a cocina
          </Button>
        </div>

        {sendMut.isError && (
          <p className="px-5 pb-3 text-micro-12 text-danger-text">
            {sendMut.error instanceof Error ? sendMut.error.message : 'Error al enviar comanda'}
          </p>
        )}
      </div>
    </div>
  )
}
