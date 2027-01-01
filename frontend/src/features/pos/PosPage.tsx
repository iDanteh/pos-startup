import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Minus, Trash2, ShoppingBag, LogOut, AlertCircle } from 'lucide-react'
import { useNavigate } from 'react-router'
import { listProducts, listCategories, type ProductDto } from '@/api/products'
import { getCurrentSession, openSession, createSale } from '@/api/sales'
import { useAuthStore }   from '@/features/auth/authStore'
import { usePosStore, calcTicketTotals } from './posStore'
import { PaymentModal }   from './PaymentModal'
import { Spinner }        from '@/components/ui/Spinner'
import { Button }         from '@/components/ui/Button'
import { Badge }          from '@/components/ui/Badge'
import { cn }             from '@/lib/cn'
import { formatMXN }      from '@/lib/format'

export function PosPage() {
  const navigate     = useNavigate()
  const qc           = useQueryClient()
  const { logout } = useAuthStore()
  const pos = usePosStore()

  const [search,      setSearch]      = useState('')
  const [activeCat,   setActiveCat]   = useState<string | 'all'>('all')
  const [showPayment, setShowPayment] = useState(false)
  const [saleError,   setSaleError]   = useState('')

  // Cargar sesión activa
  const { data: session, isLoading: sessionLoading } = useQuery({
    queryKey: ['session', pos.terminalId],
    queryFn:  () => getCurrentSession(pos.terminalId),
    retry:    false,
  })

  useEffect(() => {
    if (session?.id) pos.setSession(session.id)
  }, [session?.id, pos])

  // Cargar categorías
  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn:  listCategories,
  })

  // Cargar productos
  const { data: productsData, isLoading: productsLoading } = useQuery({
    queryKey: ['products', search, activeCat],
    queryFn:  () => listProducts({
      search:     search || undefined,
      categoryId: activeCat !== 'all' ? activeCat : undefined,
      limit:      100,
    }),
    placeholderData: prev => prev,
  })
  const products = productsData?.items ?? []

  // Abrir sesión
  const openMut = useMutation({
    mutationFn: () => openSession(pos.terminalId, 0),
    onSuccess:  ({ sessionId }) => {
      pos.setSession(sessionId)
      qc.invalidateQueries({ queryKey: ['session'] })
    },
  })

  // Crear venta
  const saleMut = useMutation({
    mutationFn: (payload: Parameters<typeof createSale>[0]) => createSale(payload),
    onSuccess:  () => {
      pos.clearTicket()
      setShowPayment(false)
      setSaleError('')
      qc.invalidateQueries({ queryKey: ['session'] })
    },
    onError: (err: Error) => setSaleError(err.message),
  })

  const { subtotal, taxAmount, total } = calcTicketTotals(pos.items)

  async function handlePay(method: string, amount: number, cashTendered?: number) {
    if (!pos.sessionId) return
    await saleMut.mutateAsync({
      cashSessionId: pos.sessionId,
      items: pos.items.map(i => ({ productId: i.productId, quantity: i.quantity })),
      payments: [{ method, amount, cashTendered }],
    })
  }

  // ── Sin sesión abierta ─────────────────────────────────────────────────
  if (!sessionLoading && !session) {
    return (
      <div className="pos-dark flex h-screen flex-col items-center justify-center gap-6 bg-pos-bg">
        <div className="text-center">
          <ShoppingBag className="mx-auto mb-4 size-12 text-pos-fg-2" />
          <h2 className="text-heading-28 font-semibold text-pos-fg">Sin sesión abierta</h2>
          <p className="mt-1 text-body-14 text-pos-fg-2">Terminal: {pos.terminalId}</p>
        </div>
        <Button variant="accent" size="xl" loading={openMut.isPending} onClick={() => openMut.mutate()}>
          Abrir turno
        </Button>
        <Button variant="ghost" size="sm" onClick={() => { logout(); navigate('/login') }}>
          Cambiar de usuario
        </Button>
      </div>
    )
  }

  // ── POS principal ──────────────────────────────────────────────────────
  return (
    <div className="pos-dark flex h-screen overflow-hidden bg-pos-bg">

      {/* ── Columna izquierda: catálogo ─────────────────────────────── */}
      <div className="flex flex-1 flex-col overflow-hidden border-r border-pos-border">

        {/* Header */}
        <div className="flex items-center gap-3 border-b border-pos-border px-4 py-3">
          <div className="flex-1">
            <input
              type="search"
              placeholder="Buscar producto o código de barras…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="h-10 w-full rounded-12 border border-pos-border bg-pos-surface px-3.5 text-body-14 text-pos-fg placeholder:text-pos-fg-2 outline-none focus:border-pos-accent transition-colors"
            />
          </div>
          <Badge variant="accent" className="shrink-0">
            {session?.status === 'OPEN' ? 'TURNO ABIERTO' : 'CERRADO'}
          </Badge>
          <button
            onClick={() => { logout(); navigate('/login') }}
            className="rounded-12 p-2 text-pos-fg-2 hover:bg-pos-surface hover:text-pos-fg transition-colors"
            title="Salir"
          >
            <LogOut className="size-4" />
          </button>
        </div>

        {/* Filtros de categoría */}
        <div className="flex gap-2 overflow-x-auto border-b border-pos-border px-4 py-2.5 scrollbar-none">
          <button
            onClick={() => setActiveCat('all')}
            className={cn(
              'shrink-0 rounded-full px-3 py-1 text-small-13 font-medium transition-colors',
              activeCat === 'all'
                ? 'bg-pos-accent text-neutral-900'
                : 'bg-pos-surface text-pos-fg-2 hover:text-pos-fg',
            )}
          >
            Todos
          </button>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCat(cat.id)}
              className={cn(
                'shrink-0 rounded-full px-3 py-1 text-small-13 font-medium transition-colors',
                activeCat === cat.id
                  ? 'bg-pos-accent text-neutral-900'
                  : 'bg-pos-surface text-pos-fg-2 hover:text-pos-fg',
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Grid de productos */}
        <div className="flex-1 overflow-y-auto p-4">
          {productsLoading
            ? <div className="flex h-full items-center justify-center"><Spinner size="lg" className="text-pos-fg-2" /></div>
            : products.length === 0
              ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-pos-fg-2">
                  <AlertCircle className="size-8" />
                  <p className="text-body-14">No hay productos</p>
                </div>
              )
              : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {products.map(p => (
                    <ProductCard key={p.id} product={p} onAdd={() => pos.addItem({
                      productId:   p.id,
                      name:        p.name,
                      price:       p.price,
                      taxRate:     p.taxRate,
                      taxIncluded: p.taxIncluded,
                    })} />
                  ))}
                </div>
              )
          }
        </div>
      </div>

      {/* ── Columna derecha: ticket ─────────────────────────────────── */}
      <div className="flex w-80 flex-col bg-pos-surface xl:w-96">

        {/* Header ticket */}
        <div className="flex items-center justify-between border-b border-pos-border px-4 py-3">
          <h2 className="text-body-15 font-semibold text-pos-fg">
            Ticket <span className="text-pos-fg-2">({pos.items.length})</span>
          </h2>
          {pos.items.length > 0 && (
            <button
              onClick={pos.clearTicket}
              className="text-small-12 text-pos-fg-2 hover:text-danger-text transition-colors"
            >
              Limpiar
            </button>
          )}
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto">
          {pos.items.length === 0
            ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-pos-fg-2">
                <ShoppingBag className="size-8 opacity-40" />
                <p className="text-small-13 text-center">Toca un producto para agregarlo al ticket</p>
              </div>
            )
            : pos.items.map(item => (
              <div key={item.productId} className="flex items-center gap-3 border-b border-pos-border px-4 py-3">
                <div className="flex-1 min-w-0">
                  <p className="truncate text-small-13 font-medium text-pos-fg">{item.name}</p>
                  <p className="font-mono text-small-12 text-pos-fg-2 tabular">{formatMXN(item.price)}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => pos.decrementItem(item.productId)}
                    className="flex size-7 items-center justify-center rounded-full bg-pos-surface-2 text-pos-fg-2 hover:text-pos-fg transition-colors"
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <span className="w-6 text-center font-mono text-small-13 font-semibold text-pos-fg tabular">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => pos.incrementItem(item.productId)}
                    className="flex size-7 items-center justify-center rounded-full bg-pos-surface-2 text-pos-fg-2 hover:text-pos-fg transition-colors"
                  >
                    <Plus className="size-3.5" />
                  </button>
                  <button
                    onClick={() => pos.removeItem(item.productId)}
                    className="ml-1 flex size-7 items-center justify-center rounded-full text-pos-fg-2 hover:text-danger-text transition-colors"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            ))
          }
        </div>

        {/* Totales + Cobrar */}
        <div className="border-t border-pos-border p-4 space-y-3">
          <div className="space-y-1.5 text-small-13">
            <div className="flex justify-between text-pos-fg-2">
              <span>Subtotal</span>
              <span className="font-mono tabular">{formatMXN(subtotal)}</span>
            </div>
            <div className="flex justify-between text-pos-fg-2">
              <span>IVA (16%)</span>
              <span className="font-mono tabular">{formatMXN(taxAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-pos-border pt-2 text-body-16 font-semibold text-pos-fg">
              <span>Total</span>
              <span className="font-mono tabular">{formatMXN(total)}</span>
            </div>
          </div>

          {saleError && (
            <p className="rounded-12 bg-danger-tint/10 px-3 py-2 text-small-12 text-danger-text">
              {saleError}
            </p>
          )}

          <Button
            variant="accent"
            size="xl"
            fullWidth
            disabled={pos.items.length === 0 || !pos.sessionId}
            onClick={() => { setSaleError(''); setShowPayment(true) }}
          >
            Cobrar {pos.items.length > 0 && formatMXN(total)}
          </Button>

          <button
            onClick={() => navigate('/dashboard')}
            className="w-full text-center text-small-12 text-pos-fg-2 hover:text-pos-fg transition-colors py-1"
          >
            Ir al dashboard →
          </button>
        </div>
      </div>

      {/* Modal de pago */}
      {showPayment && (
        <PaymentModal
          total={total}
          onPay={handlePay}
          onClose={() => setShowPayment(false)}
        />
      )}
    </div>
  )
}

// ── Tarjeta de producto ────────────────────────────────────────────────────
function ProductCard({ product, onAdd }: { product: ProductDto; onAdd: () => void }) {
  return (
    <button
      onClick={onAdd}
      className="flex flex-col rounded-16 border border-pos-border bg-pos-surface p-3 text-left transition-all hover:border-pos-accent hover:shadow-raised-8 active:scale-95"
    >
      {/* Placeholder imagen */}
      <div className="mb-2.5 flex h-16 items-center justify-center rounded-12 bg-pos-surface-2 text-2xl">
        🛍️
      </div>
      <p className="truncate-2 text-small-13 font-medium text-pos-fg leading-tight">{product.name}</p>
      <p className="mt-1.5 font-mono text-body-15 font-semibold text-pos-accent tabular">
        {formatMXN(product.price)}
      </p>
    </button>
  )
}
