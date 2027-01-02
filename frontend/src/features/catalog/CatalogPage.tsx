import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { Search, Package, Upload, Plus, X } from 'lucide-react'
import { listProducts, listCategories, createProduct } from '@/api/products'
import { Card }    from '@/components/ui/Card'
import { Badge }   from '@/components/ui/Badge'
import { Button }  from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { formatMXN } from '@/lib/format'

export function CatalogPage() {
  const navigate    = useNavigate()
  const qc          = useQueryClient()
  const [search,      setSearch]      = useState('')
  const [activeCat,   setActiveCat]   = useState<string | 'all'>('all')
  const [page,        setPage]        = useState(1)
  const [showCreate,  setShowCreate]  = useState(false)
  const LIMIT = 20

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn:  listCategories,
  })

  const { data, isLoading } = useQuery({
    queryKey: ['products', search, activeCat, page],
    queryFn:  () => listProducts({
      search:     search || undefined,
      categoryId: activeCat !== 'all' ? activeCat : undefined,
      page,
      limit: LIMIT,
    }),
    placeholderData: prev => prev,
  })

  const products   = data?.items ?? []
  const totalPages = data ? Math.ceil(data.total / LIMIT) : 1

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-heading-24 font-semibold text-fg">Catálogo</h1>
          <p className="text-body-14 text-fg-secondary">{data?.total ?? '…'} productos</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => navigate('/catalog/import')}>
            <Upload className="size-4 mr-1.5" />Importar CSV
          </Button>
          <Button variant="primary" size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="size-4 mr-1.5" />Nuevo producto
          </Button>
        </div>
      </div>

      {/* Barra de búsqueda */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-fg-tertiary" />
        <input
          type="search"
          placeholder="Buscar por nombre, SKU o código de barras…"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1) }}
          className="h-10 w-full rounded-sm border border-neutral-300 bg-subtle pl-10 pr-4 text-body-14 text-fg placeholder:text-fg-tertiary hover:border-neutral-400 focus:bg-card focus:border-focus focus:shadow-focus-soft outline-none transition-colors"
        />
      </div>

      {/* Filtro categorías */}
      <div className="flex gap-2 flex-wrap">
        {[{ id: 'all', name: 'Todos' }, ...categories].map(cat => (
          <button
            key={cat.id}
            onClick={() => { setActiveCat(cat.id); setPage(1) }}
            className={`rounded-full border px-3 py-1 text-small-13 font-medium transition-colors ${
              activeCat === cat.id
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-line bg-card text-fg-secondary hover:border-neutral-300 hover:text-fg'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Tabla */}
      <Card padding="none">
        {/* Header */}
        <div className="grid grid-cols-[2fr_1fr_1fr_1fr_80px] gap-4 border-b border-line px-5 h-10 items-center bg-subtle text-micro-12 font-semibold text-fg-tertiary uppercase tracking-wide">
          <span>Producto</span>
          <span>Precio</span>
          <span>Costo</span>
          <span>Margen</span>
          <span>Estado</span>
        </div>

        {isLoading
          ? <div className="flex justify-center py-12"><Spinner size="lg" /></div>
          : products.length === 0
            ? (
              <div className="flex flex-col items-center gap-2 py-12 text-fg-tertiary">
                <Package className="size-8" />
                <p className="text-body-14">Sin resultados</p>
              </div>
            )
            : products.map(p => (
              <div key={p.id} className="grid grid-cols-[2fr_1fr_1fr_1fr_80px] gap-4 items-center border-b border-line px-5 h-[52px] last:border-0 hover:bg-subtle transition-colors">
                <div className="min-w-0">
                  <p className="truncate text-body-14 font-medium text-fg">{p.name}</p>
                  <p className="text-micro-12 text-fg-tertiary">{p.barcode ?? p.sku ?? '—'}</p>
                </div>
                <p className="font-mono text-body-14 text-fg tabular">{formatMXN(p.price)}</p>
                <p className="font-mono text-body-14 text-fg-secondary tabular">{formatMXN(p.cost)}</p>
                <p className={`font-mono text-body-14 tabular font-medium ${p.margin >= 30 ? 'text-success-text' : p.margin >= 15 ? 'text-warning-text' : 'text-danger-text'}`}>
                  {p.margin.toFixed(1)}%
                </p>
                <Badge variant={p.isActive ? 'success' : 'default'}>
                  {p.isActive ? 'Activo' : 'Inactivo'}
                </Badge>
              </div>
            ))
        }
      </Card>

      {showCreate && (
        <CreateProductModal
          categories={categories}
          onClose={() => setShowCreate(false)}
          onSuccess={() => {
            setShowCreate(false)
            qc.invalidateQueries({ queryKey: ['products'] })
          }}
        />
      )}

      {/* Paginación */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-small-13 text-fg-secondary">
            Página {page} de {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage(p => p - 1)}
              className="rounded-md border border-line bg-card px-4 py-2 text-small-13 font-medium text-fg-secondary hover:bg-subtle disabled:opacity-40 transition-colors"
            >
              Anterior
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage(p => p + 1)}
              className="rounded-md border border-line bg-card px-4 py-2 text-small-13 font-medium text-fg-secondary hover:bg-subtle disabled:opacity-40 transition-colors"
            >
              Siguiente
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Modal crear producto ──────────────────────────────────────────────────────

const inputCls = 'w-full h-9 rounded-md border border-line bg-card px-3 text-small-13 text-fg placeholder:text-fg-tertiary focus:outline-none focus:border-action transition-colors'

function CreateProductModal({
  categories,
  onClose,
  onSuccess,
}: {
  categories: { id: string; name: string }[]
  onClose:    () => void
  onSuccess:  () => void
}) {
  const [form, setForm] = useState({
    name:           '',
    barcode:        '',
    categoryId:     '',
    price:          '',
    cost:           '',
    taxIncluded:    false,
    trackInventory: true,
    minStock:       '',
  })
  const [error, setError] = useState('')

  const mut = useMutation({
    mutationFn: () => createProduct({
      name:           form.name.trim(),
      barcode:        form.barcode.trim() || null,
      sku:            null,
      categoryId:     form.categoryId || null,
      description:    null,
      unit:           'pza',
      price:          parseFloat(form.price),
      cost:           parseFloat(form.cost) || 0,
      taxRate:        0.16,
      taxIncluded:    form.taxIncluded,
      trackInventory: form.trackInventory,
      minStock:       form.minStock ? parseInt(form.minStock) : null,
      imageUrl:       null,
      isActive:       true,
    }),
    onSuccess,
    onError: () => setError('No se pudo guardar el producto. Verifica los datos.'),
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!form.name.trim())           return setError('El nombre es requerido.')
    if (!form.price || isNaN(parseFloat(form.price))) return setError('El precio debe ser un número válido.')
    mut.mutate()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-xl border border-line bg-card shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-small-13 font-semibold text-fg">Nuevo producto</h2>
          <button onClick={onClose} className="rounded-sm p-1 text-fg-tertiary hover:text-fg transition-colors">
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-small-13 font-medium text-fg">Nombre <span className="text-danger-text">*</span></label>
            <input
              autoFocus
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className={inputCls}
              placeholder="Ej. Coca-Cola 600ml"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-small-13 font-medium text-fg">Código de barras <span className="text-micro-12 font-normal text-fg-tertiary">opcional</span></label>
              <input
                value={form.barcode}
                onChange={e => setForm(f => ({ ...f, barcode: e.target.value }))}
                className={inputCls}
                placeholder="7501234567890"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-small-13 font-medium text-fg">Categoría <span className="text-micro-12 font-normal text-fg-tertiary">opcional</span></label>
              <select
                value={form.categoryId}
                onChange={e => setForm(f => ({ ...f, categoryId: e.target.value }))}
                className={inputCls}
              >
                <option value="">Sin categoría</option>
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-small-13 font-medium text-fg">Precio de venta <span className="text-danger-text">*</span></label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-small-13 text-fg-tertiary">$</span>
                <input
                  type="number" min="0" step="0.01"
                  value={form.price}
                  onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                  className={`${inputCls} pl-6`}
                  placeholder="0.00"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-small-13 font-medium text-fg">Costo <span className="text-micro-12 font-normal text-fg-tertiary">opcional</span></label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-small-13 text-fg-tertiary">$</span>
                <input
                  type="number" min="0" step="0.01"
                  value={form.cost}
                  onChange={e => setForm(f => ({ ...f, cost: e.target.value }))}
                  className={`${inputCls} pl-6`}
                  placeholder="0.00"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.taxIncluded}
                onChange={e => setForm(f => ({ ...f, taxIncluded: e.target.checked }))}
                className="size-4 rounded border-line accent-action"
              />
              <span className="text-small-13 text-fg">Precio incluye IVA (16%)</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.trackInventory}
                onChange={e => setForm(f => ({ ...f, trackInventory: e.target.checked }))}
                className="size-4 rounded border-line accent-action"
              />
              <span className="text-small-13 text-fg">Controlar inventario</span>
            </label>
          </div>

          {form.trackInventory && (
            <div className="space-y-1.5">
              <label className="text-small-13 font-medium text-fg">Stock mínimo <span className="text-micro-12 font-normal text-fg-tertiary">opcional</span></label>
              <input
                type="number" min="0" step="1"
                value={form.minStock}
                onChange={e => setForm(f => ({ ...f, minStock: e.target.value }))}
                className={inputCls}
                placeholder="Ej. 5"
              />
            </div>
          )}

          {error && (
            <p className="text-small-13 text-danger-text">{error}</p>
          )}
        </form>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-line px-5 py-4">
          <Button variant="secondary" size="sm" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" size="sm" loading={mut.isPending} onClick={handleSubmit as never}>
            Crear producto
          </Button>
        </div>
      </div>
    </div>
  )
}
