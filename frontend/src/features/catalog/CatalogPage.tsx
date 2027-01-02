import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { Search, Package, Upload } from 'lucide-react'
import { listProducts, listCategories } from '@/api/products'
import { Card }    from '@/components/ui/Card'
import { Badge }   from '@/components/ui/Badge'
import { Button }  from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { formatMXN } from '@/lib/format'

export function CatalogPage() {
  const navigate    = useNavigate()
  const [search,    setSearch]    = useState('')
  const [activeCat, setActiveCat] = useState<string | 'all'>('all')
  const [page,      setPage]      = useState(1)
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
        <Button variant="secondary" size="sm" onClick={() => navigate('/catalog/import')}>
          <Upload className="size-4 mr-1.5" />Importar CSV
        </Button>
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
