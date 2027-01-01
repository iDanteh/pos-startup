import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Users, RefreshCw } from 'lucide-react'
import { listTables, openOrder, type TableDto } from '@/api/restaurant'
import { OrderDrawer }      from './OrderDrawer'
import { Badge }            from '@/components/ui/Badge'
import { Button }           from '@/components/ui/Button'
import { Spinner }          from '@/components/ui/Spinner'
import { cn }               from '@/lib/cn'

// ── Colores por estado ────────────────────────────────────────────────────────
const statusStyle: Record<TableDto['status'], { card: string; badge: string; label: string }> = {
  AVAILABLE: {
    card:  'border-success-border/50 bg-success-tint/20 hover:border-success-border hover:shadow-raised cursor-pointer',
    badge: 'success',
    label: 'Disponible',
  },
  OCCUPIED: {
    card:  'border-warning-border/60 bg-warning-tint/20 hover:border-warning-border hover:shadow-raised cursor-pointer',
    badge: 'warning',
    label: 'Ocupada',
  },
  RESERVED: {
    card:  'border-info-border/50 bg-info-tint/20 hover:border-info-border hover:shadow-raised cursor-pointer',
    badge: 'default',
    label: 'Reservada',
  },
  BLOCKED: {
    card:  'border-line bg-subtle opacity-60',
    badge: 'default',
    label: 'Bloqueada',
  },
}

export function TablesPage() {
  const qc = useQueryClient()
  const [selected,    setSelected]    = useState<TableDto | null>(null)
  const [opening,     setOpening]     = useState<string | null>(null)   // tableId in progress
  const [openModal,   setOpenModal]   = useState<TableDto | null>(null) // waiting for guestCount

  const { data, isLoading, refetch } = useQuery({
    queryKey:       ['tables'],
    queryFn:        listTables,
    refetchInterval: 20_000,
  })

  const tables = data?.items ?? []

  // Agrupar por zona
  const zones = [...new Set(tables.map(t => t.zone ?? 'Sin zona'))]

  function handleTableClick(table: TableDto) {
    if (table.status === 'BLOCKED') return
    if (table.status === 'AVAILABLE' || table.status === 'RESERVED') {
      setOpenModal(table)
    } else {
      setSelected(table)
    }
  }

  async function handleOpenTable(guestCount: number) {
    if (!openModal) return
    setOpening(openModal.id)
    try {
      await openOrder(openModal.id, guestCount)
      qc.invalidateQueries({ queryKey: ['tables'] })
      setOpenModal(null)
    } catch { /* handled inline */ }
    setOpening(null)
  }

  const occupied = tables.filter(t => t.status === 'OCCUPIED').length

  return (
    <div className="p-6 space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-heading-24 font-semibold text-fg tracking-tight">Mesas</h1>
          <p className="text-body-14 text-fg-secondary">
            {occupied > 0 ? `${occupied} de ${tables.length} ocupadas` : `${tables.length} mesas`}
          </p>
        </div>
        <button
          onClick={() => refetch()}
          className="flex items-center gap-2 rounded-md border border-line bg-card px-3 py-2 text-small-13 font-medium text-fg-secondary hover:bg-subtle transition-colors"
        >
          <RefreshCw className="size-3.5" />
          Actualizar
        </button>
      </div>

      {/* Contenido */}
      {isLoading ? (
        <div className="flex justify-center py-24"><Spinner size="lg" /></div>
      ) : tables.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="space-y-8">
          {zones.map(zone => (
            <div key={zone}>
              <h2 className="mb-3 text-small-13 font-semibold uppercase tracking-wide text-fg-tertiary">
                {zone}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
                {tables
                  .filter(t => (t.zone ?? 'Sin zona') === zone)
                  .map(table => (
                    <TableCard
                      key={table.id}
                      table={table}
                      onClick={() => handleTableClick(table)}
                    />
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: abrir mesa */}
      {openModal && (
        <OpenTableModal
          table={openModal}
          loading={opening === openModal.id}
          onConfirm={handleOpenTable}
          onClose={() => setOpenModal(null)}
        />
      )}

      {/* Drawer: orden activa */}
      {selected && (
        <OrderDrawer
          table={selected}
          onClose={() => { setSelected(null); qc.invalidateQueries({ queryKey: ['tables'] }) }}
        />
      )}
    </div>
  )
}

// ── TableCard ─────────────────────────────────────────────────────────────────
function TableCard({ table, onClick }: { table: TableDto; onClick: () => void }) {
  const s = statusStyle[table.status]
  const elapsed = table.currentOrder
    ? formatElapsed(new Date(table.currentOrder.openedAt))
    : null

  return (
    <button
      onClick={onClick}
      className={cn(
        'flex flex-col items-start rounded-xl border p-4 transition-all text-left shadow-card',
        s.card,
      )}
    >
      {/* Número de mesa */}
      <div className="flex w-full items-start justify-between mb-3">
        <span className="font-mono text-display-44 font-bold text-fg leading-none">
          {table.number}
        </span>
        <Badge variant={s.badge as 'success' | 'warning' | 'default'}>{s.label}</Badge>
      </div>

      {/* Info capacidad */}
      <div className="flex items-center gap-1.5 text-micro-12 text-fg-secondary">
        <Users className="size-3" />
        {table.capacity} personas
      </div>

      {/* Si ocupada: detalles de la orden */}
      {table.currentOrder && (
        <div className="mt-2.5 w-full border-t border-line pt-2.5 space-y-0.5">
          <p className="text-micro-12 text-fg-tertiary">{elapsed}</p>
          <p className="text-micro-12 text-fg-secondary">
            {table.currentOrder.totalItems} ítem{table.currentOrder.totalItems !== 1 ? 's' : ''}
            · {table.currentOrder.guestCount} com.
          </p>
        </div>
      )}
    </button>
  )
}

// ── OpenTableModal ────────────────────────────────────────────────────────────
function OpenTableModal({
  table, loading, onConfirm, onClose,
}: {
  table:     TableDto
  loading:   boolean
  onConfirm: (guestCount: number) => void
  onClose:   () => void
}) {
  const [count, setCount] = useState(2)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl bg-card border border-line shadow-modal p-6 space-y-5">
        <div>
          <h2 className="text-heading-20 font-semibold text-fg">
            Abrir Mesa {table.number}
          </h2>
          <p className="text-body-14 text-fg-secondary mt-0.5">
            Capacidad: {table.capacity} personas
          </p>
        </div>

        {/* Selector de comensales */}
        <div>
          <label className="block text-small-13 font-medium text-fg-secondary mb-2">
            Número de comensales
          </label>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCount(c => Math.max(1, c - 1))}
              className="flex size-10 items-center justify-center rounded-md border border-line bg-subtle text-fg-secondary hover:bg-selected transition-colors text-lg font-semibold"
            >
              −
            </button>
            <span className="w-12 text-center font-mono text-heading-24 font-bold text-fg tabular">
              {count}
            </span>
            <button
              onClick={() => setCount(c => Math.min(table.capacity, c + 1))}
              className="flex size-10 items-center justify-center rounded-md border border-line bg-subtle text-fg-secondary hover:bg-selected transition-colors text-lg font-semibold"
            >
              +
            </button>
          </div>
        </div>

        <div className="flex gap-3 pt-1">
          <Button variant="secondary" fullWidth onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            fullWidth
            loading={loading}
            onClick={() => onConfirm(count)}
          >
            Abrir mesa
          </Button>
        </div>
      </div>
    </div>
  )
}

// ── Empty State ───────────────────────────────────────────────────────────────
function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 py-24 text-fg-tertiary">
      <div className="size-12 flex items-center justify-center rounded-full bg-subtle border border-line text-2xl">
        🍽️
      </div>
      <p className="text-body-14 font-medium">Sin mesas configuradas</p>
      <p className="text-small-13 text-center max-w-xs leading-relaxed">
        Activa el módulo de mesas en la configuración del tenant y crea zonas y mesas desde el backend.
      </p>
    </div>
  )
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatElapsed(from: Date): string {
  const mins = Math.floor((Date.now() - from.getTime()) / 60_000)
  if (mins < 60) return `Hace ${mins} min`
  const hrs = Math.floor(mins / 60)
  const rem = mins % 60
  return `${hrs}h ${rem}m`
}
