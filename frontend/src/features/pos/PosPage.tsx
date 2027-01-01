import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Minus, Trash2, ShoppingBag, LogOut, AlertCircle, LayoutDashboard } from 'lucide-react'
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
  const { logout }   = useAuthStore()
  const pos          = usePosStore()
  const setSession   = usePosStore(s => s.setSession)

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
    if (session?.id) setSession(session.id)
  }, [session?.id, setSession])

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
      setSession(sessionId)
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
      items:    pos.items.map(i => ({ productId: i.productId, quantity: i.quantity })),
      payments: [{ method, amount, cashTendered }],
    })
  }

  // ── Sin sesión abierta ─────────────────────────────────────────────────
  if (!sessionLoading && !session) {
    return (
      <div className="pos-dark flex h-screen flex-col items-center justify-center gap-8 bg-pos-bg">
        <div className="text-center space-y-3">
          <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-pos-surface-2 border border-pos-border">
            <ShoppingBag className="size-7 text-pos-fg-2" />
          </div>
          <h2 className="text-heading-24 font-semibold text-pos-fg tracking-tight">Sin turno activo</h2>
          <p className="text-body-14 text-pos-fg-2">Terminal <span className="font-mono text-pos-fg">{pos.terminalId}</span></p>
        </div>
        <div className="flex flex-col items-center gap-3">
          <Button variant="accent" size="xl" loading={openMut.isPending} onClick={() => openMut.mutate()}>
            Abrir turno
          </Button>
          <button
            onClick={() => { logout(); navigate('/login') }}
            className="text-small-13 text-pos-fg-2 hover:text-pos-fg transition-colors"
          >
            Cambiar de usuario
          </button>
        </div>
      </div>
    )
  }

  // ── POS principal ──────────────────────────────────────────────────────
  return (
    <div className="pos-dark flex h-screen overflow-hidden bg-pos-bg">

      {/* ── Columna izquierda: catálogo ──────────────────────── */}
      <div className="flex flex-1 flex-col overflow-hidden border-r border-pos-border">

        {/* Header */}
        <div className="flex items-center gap-3 border-b border-pos-border px-4 py-3">
          <div className="flex-1">
            <input
              type="search"
              placeholder="Buscar producto o código de barras…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="h-12 w-full rounded-md border border-pos-border bg-pos-surface px-3.5 text-body-14 text-pos-fg placeholder:text-pos-fg-2 outline-none focus:border-pos-accent transition-colors"
            />
          </div>
          <Badge variant="accent" className="shrink-0">
            {session?.status === 'OPEN' ? 'TURNO ABIERTO' : 'CERRADO'}
          </Badge>
          <button
            onClick={() => navigate('/dashboard')}
            className="rounded-sm p-2 text-pos-fg-2 hover:bg-pos-surface hover:text-pos-fg transition-colors"
            title="Dashboard"
          >
            <LayoutDashboard className="size-4" />
          </button>
          <button
            onClick={() => { logout(); navigate('/login') }}
            className="rounded-sm p-2 text-pos-fg-2 hover:bg-pos-surface hover:text-pos-fg transition-colors"
            title="Salir"
          >
            <LogOut className="size-4" />
          </button>
        </div>

        {/* Filtros de categoría */}
        <div className="flex gap-2 overflow-x-auto border-b border-pos-border px-4 py-2.5 scrollbar-none">
          {[{ id: 'all', name: 'Todos' }, ...categories].map(cat => (
            <button
              key={cat.id}
              onClick={() => setActiveCat(cat.id)}
              className={cn(
                'shrink-0 rounded-full px-3.5 py-1.5 text-small-13 font-medium transition-colors',
                activeCat === cat.id
                  ? 'bg-pos-accent-dim text-pos-accent border border-pos-accent/40'
                  : 'bg-pos-surface text-pos-fg-2 hover:bg-pos-surface-2 hover:text-pos-fg',
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Grid de productos */}
        <div className="flex-1 overflow-y-auto p-4">
          {productsLoading
            ? (
              <div className="flex h-full items-center justify-center">
                <Spinner size="lg" className="text-pos-fg-2" />
              </div>
            )
            : products.length === 0
              ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-pos-fg-2">
                  <AlertCircle className="size-10 opacity-50" />
                  <p className="text-body-14">No hay productos disponibles</p>
                  {search && (
                    <button onClick={() => setSearch('')} className="text-small-13 text-pos-accent hover:underline">
                      Limpiar búsqueda
                    </button>
                  )}
                </div>
              )
              : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-3">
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

      {/* ── Columna derecha: ticket ──────────────────────────── */}
      <div className="flex w-80 flex-col bg-pos-surface xl:w-96">

        {/* Header ticket */}
        <div className="flex items-center justify-between border-b border-pos-border px-4 py-3">
          <h2 className="text-body-14 font-semibold text-pos-fg">
            Ticket
            {pos.items.length > 0 && (
              <span className="ml-1.5 inline-flex size-5 items-center justify-center rounded-full bg-pos-accent text-micro-12 text-white font-semibold">
                {pos.items.length}
              </span>
            )}
          </h2>
          {pos.items.length > 0 && (
            <button
              onClick={pos.clearTicket}
              className="text-micro-12 text-pos-fg-2 hover:text-danger-text transition-colors"
            >
              Limpiar
            </button>
          )}
        </div>

        {/* Ítems */}
        <div className="flex-1 overflow-y-auto">
          {pos.items.length === 0
            ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-pos-fg-2">
                <ShoppingBag className="size-10 opacity-30" />
                <p className="text-small-13 text-center leading-relaxed">
                  Toca un producto<br />para agregarlo al ticket
                </p>
              </div>
            )
            : pos.items.map(item => (
              <div key={item.productId} className="border-b border-pos-border px-4 min-h-[56px] py-2.5">
                <div className="flex items-start gap-3">
                  {/* Nombre + precio unitario */}
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-small-13 font-medium text-pos-fg leading-snug">{item.name}</p>
                    <p className="font-mono text-micro-12 text-pos-fg-2 tabular mt-0.5">
                      {formatMXN(item.price)} c/u
                    </p>
                  </div>
                  {/* Subtotal de línea */}
                  <p className="shrink-0 font-mono text-body-14 font-semibold text-pos-fg tabular">
                    {formatMXN(item.price * item.quantity)}
                  </p>
                </div>

                {/* Controles de cantidad */}
                <div className="mt-2.5 flex items-center gap-1.5">
                  <button
                    onClick={() => pos.decrementItem(item.productId)}
                    className="flex h-10 w-10 items-center justify-center rounded-sm bg-pos-surface-2 text-pos-fg-2 hover:bg-pos-border hover:text-pos-fg transition-colors"
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <span className="w-8 text-center font-mono text-small-13 font-semibold text-pos-fg tabular">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => pos.incrementItem(item.productId)}
                    className="flex h-10 w-10 items-center justify-center rounded-sm bg-pos-surface-2 text-pos-fg-2 hover:bg-pos-border hover:text-pos-fg transition-colors"
                  >
                    <Plus className="size-3.5" />
                  </button>
                  <button
                    onClick={() => pos.removeItem(item.productId)}
                    className="ml-auto flex h-10 w-10 items-center justify-center rounded-sm text-pos-fg-2 hover:bg-danger-tint/20 hover:text-danger-text transition-colors"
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
            <div className="flex justify-between border-t border-pos-border pt-2.5">
              <span className="text-heading-20 font-bold text-pos-fg">Total</span>
              <span className="font-mono text-heading-32 font-bold tabular text-pos-fg">{formatMXN(total)}</span>
            </div>
          </div>

          {saleError && (
            <p className="rounded-md bg-danger-tint/10 px-3 py-2.5 text-micro-12 text-danger-text border border-danger-border/30">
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
            {pos.items.length > 0 ? `Cobrar ${formatMXN(total)}` : 'Cobrar'}
          </Button>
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
      className="group flex flex-col min-h-[120px] p-3 rounded-lg border border-pos-border bg-pos-surface text-left shadow-pos-card active:scale-[0.97] transition-transform duration-100 hover:border-pos-accent/60 hover:bg-pos-surface-2"
    >
      {/* Placeholder imagen */}
      <div className="mb-2.5 flex h-14 items-center justify-center rounded-md bg-pos-surface-2 group-hover:bg-pos-border transition-colors text-2xl">
        🛍️
      </div>
      <p className="truncate-2 text-small-13 font-medium text-pos-fg leading-snug">{product.name}</p>
      <p className="mt-2 font-sans tabular text-body-14 font-semibold text-pos-accent">
        {formatMXN(product.price)}
      </p>
    </button>
  )
}
