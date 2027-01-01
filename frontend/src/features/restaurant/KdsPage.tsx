import { useState, useEffect, useRef } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { ChefHat, Wifi, WifiOff, CheckCircle2 } from 'lucide-react'
import {
  getActiveKds,
  updateComandaStatus,
  type KdsComandaDto,
} from '@/api/restaurant'
import { cn } from '@/lib/cn'

// ── Tipos ─────────────────────────────────────────────────────────────────────
type KdsStatus = KdsComandaDto['status']

interface KdsEventPayload {
  type:        'COMANDA_NEW' | 'COMANDA_STATUS'
  comandaId:   string
  orderId:     string
  tableNumber: string
  sequence:    number
  status:      KdsStatus
  items?:      KdsComandaDto['items']
  sentAt:      string
}

// ── Columnas de la pantalla KDS ───────────────────────────────────────────────
const COLUMNS: { status: KdsStatus; label: string; color: string; next: KdsStatus | null }[] = [
  { status: 'PENDING',   label: 'Pendiente',   color: 'border-t-amber-400',  next: 'PREPARING' },
  { status: 'PREPARING', label: 'Preparando',  color: 'border-t-blue-400',   next: 'READY'     },
  { status: 'READY',     label: 'Listo',        color: 'border-t-emerald-400', next: null        },
]

// ── KDS Page ──────────────────────────────────────────────────────────────────
export function KdsPage() {
  const [comandas, setComandas] = useState<Map<string, KdsComandaDto>>(new Map())
  const [online,   setOnline]   = useState(true)
  const evtRef = useRef<EventSource | null>(null)

  // Cargar snapshot inicial de comandas activas
  useQuery({
    queryKey: ['kds-active'],
    queryFn:  async () => {
      const { items } = await getActiveKds()
      setComandas(prev => {
        const next = new Map(prev)
        items.forEach(c => next.set(c.comandaId, c))
        return next
      })
      return items
    },
    refetchInterval: 30_000,  // fallback poll en caso de que SSE falle
  })

  // SSE — escuchar eventos en tiempo real
  useEffect(() => {
    const token = localStorage.getItem('pos_token')
    if (!token) return

    const es = new EventSource(`/api/v1/kds?token=${token}`)
    evtRef.current = es

    es.onopen    = () => setOnline(true)
    es.onerror   = () => setOnline(false)
    es.onmessage = (e: MessageEvent<string>) => {
      try {
        const payload = JSON.parse(e.data) as KdsEventPayload
        setComandas(prev => {
          const next = new Map(prev)

          if (payload.type === 'COMANDA_NEW') {
            next.set(payload.comandaId, {
              comandaId:   payload.comandaId,
              orderId:     payload.orderId,
              tableNumber: payload.tableNumber,
              sequence:    payload.sequence,
              status:      payload.status as KdsStatus,
              items:       (payload.items ?? []).map(i => ({
                productId:   '',
                productName: i.productName,
                quantity:    i.quantity,
                modifiers:   i.modifiers,
                notes:       i.notes,
                status:      i.status,
              })),
              sentAt: payload.sentAt,
            })
          } else if (payload.type === 'COMANDA_STATUS') {
            const existing = prev.get(payload.comandaId)
            if (existing) {
              const updated = { ...existing, status: payload.status as KdsStatus }
              // Remover si ya está DELIVERED o CANCELLED
              if (['DELIVERED', 'CANCELLED'].includes(payload.status)) {
                next.delete(payload.comandaId)
              } else {
                next.set(payload.comandaId, updated)
              }
            }
          }
          return next
        })
      } catch { /* ignore malformed event */ }
    }

    return () => { es.close(); evtRef.current = null }
  }, [])

  // Avanzar estado de comanda
  const advanceMut = useMutation({
    mutationFn: ({ comandaId, status }: { comandaId: string; status: KdsStatus }) =>
      updateComandaStatus(comandaId, status as 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED'),
    onSuccess: (_data, { comandaId, status }) => {
      setComandas(prev => {
        const next = new Map(prev)
        const existing = prev.get(comandaId)
        if (!existing) return next
        if (['DELIVERED', 'CANCELLED'].includes(status)) {
          next.delete(comandaId)
        } else {
          next.set(comandaId, { ...existing, status })
        }
        return next
      })
    },
  })

  const commandaList = Array.from(comandas.values())

  return (
    <div className="pos-dark flex h-screen flex-col bg-pos-bg overflow-hidden">

      {/* Header */}
      <div className="flex items-center justify-between border-b border-pos-border px-6 py-4 shrink-0">
        <div className="flex items-center gap-3">
          <ChefHat className="size-6 text-pos-accent" />
          <h1 className="text-heading-20 font-semibold text-pos-fg tracking-tight">
            Pantalla de Cocina
          </h1>
        </div>
        <div className="flex items-center gap-2 text-small-13">
          {online ? (
            <span className="flex items-center gap-1.5 text-success-solid">
              <Wifi className="size-4" />En línea
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-warning-solid">
              <WifiOff className="size-4" />Reconectando…
            </span>
          )}
          <span className="text-pos-fg-2">
            {commandaList.filter(c => c.status !== 'READY').length} pendientes
          </span>
        </div>
      </div>

      {/* Columnas Kanban */}
      <div className="flex flex-1 gap-0 overflow-hidden">
        {COLUMNS.map(col => {
          const items = commandaList.filter(c => c.status === col.status)
          return (
            <div
              key={col.status}
              className="flex flex-1 flex-col border-r border-pos-border last:border-0 overflow-hidden"
            >
              {/* Cabecera columna */}
              <div className={cn(
                'border-t-4 px-4 py-3 shrink-0 flex items-center justify-between',
                col.color,
              )}>
                <span className="text-small-13 font-semibold text-pos-fg uppercase tracking-wide">
                  {col.label}
                </span>
                {items.length > 0 && (
                  <span className="inline-flex size-6 items-center justify-center rounded-full bg-pos-surface-2 text-micro-12 font-bold text-pos-fg-2">
                    {items.length}
                  </span>
                )}
              </div>

              {/* Tarjetas */}
              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {items.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-12 text-pos-fg-2 opacity-40">
                    <CheckCircle2 className="size-8" />
                    <p className="text-small-13">Sin comandas</p>
                  </div>
                ) : (
                  items.map(comanda => (
                    <ComandaCard
                      key={comanda.comandaId}
                      comanda={comanda}
                      nextStatus={col.next}
                      advancing={advanceMut.isPending && advanceMut.variables?.comandaId === comanda.comandaId}
                      onAdvance={(nextStatus) =>
                        advanceMut.mutate({ comandaId: comanda.comandaId, status: nextStatus })
                      }
                    />
                  ))
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Tarjeta de comanda ─────────────────────────────────────────────────────────
function ComandaCard({
  comanda,
  nextStatus,
  advancing,
  onAdvance,
}: {
  comanda:    KdsComandaDto
  nextStatus: KdsStatus | null
  advancing:  boolean
  onAdvance:  (status: KdsStatus) => void
}) {
  const elapsed = formatElapsed(new Date(comanda.sentAt))
  const isUrgent = minutesSince(new Date(comanda.sentAt)) >= 15

  const nextLabel: Record<string, string> = {
    PREPARING: 'Empezar',
    READY:     'Marcar Listo',
    DELIVERED: 'Entregado',
  }

  return (
    <div className={cn(
      'rounded-xl border p-4 space-y-3 transition-all',
      isUrgent
        ? 'border-danger-border/50 bg-danger-tint/10'
        : 'border-pos-border bg-pos-surface',
    )}>
      {/* Encabezado */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-mono text-heading-24 font-bold text-pos-fg leading-none">
            {comanda.tableNumber ?? '—'}
          </span>
          <span className="text-micro-12 text-pos-fg-2">
            #{comanda.sequence}
          </span>
        </div>
        <span className={cn(
          'text-micro-12 font-medium tabular',
          isUrgent ? 'text-danger-text' : 'text-pos-fg-2',
        )}>
          {elapsed}
        </span>
      </div>

      {/* Ítems */}
      <ul className="space-y-1.5">
        {comanda.items.map((item, i) => (
          <li key={i} className="flex items-start gap-2">
            <span className="shrink-0 font-mono text-small-13 font-bold text-pos-accent tabular w-6 text-right">
              {item.quantity}×
            </span>
            <div className="min-w-0">
              <p className="text-small-13 font-medium text-pos-fg leading-snug">{item.productName}</p>
              {item.modifiers?.length > 0 && (
                <p className="text-micro-12 text-pos-fg-2">{item.modifiers.join(', ')}</p>
              )}
              {item.notes && (
                <p className="text-micro-12 text-warning-solid italic">{item.notes}</p>
              )}
            </div>
          </li>
        ))}
      </ul>

      {/* Botón de avance */}
      {nextStatus && (
        <button
          onClick={() => onAdvance(nextStatus)}
          disabled={advancing}
          className={cn(
            'w-full rounded-lg py-2.5 text-small-13 font-semibold transition-all',
            comanda.status === 'PENDING'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30'
              : comanda.status === 'PREPARING'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30'
                : 'bg-pos-surface-2 text-pos-fg-2 border border-pos-border',
            advancing && 'opacity-50 cursor-wait',
          )}
        >
          {advancing ? '…' : nextLabel[nextStatus] ?? nextStatus}
        </button>
      )}
    </div>
  )
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function minutesSince(from: Date): number {
  return Math.floor((Date.now() - from.getTime()) / 60_000)
}

function formatElapsed(from: Date): string {
  const mins = minutesSince(from)
  if (mins < 60) return `${mins}m`
  return `${Math.floor(mins / 60)}h ${mins % 60}m`
}
