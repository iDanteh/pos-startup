import { useQuery } from '@tanstack/react-query'
import { TrendingUp, ShoppingCart, Receipt, AlertTriangle } from 'lucide-react'
import { listSales }   from '@/api/sales'
import { listStock }   from '@/api/inventory'
import { Card }        from '@/components/ui/Card'
import { Badge }       from '@/components/ui/Badge'
import { Spinner }     from '@/components/ui/Spinner'
import { formatMXN, formatDateTime } from '@/lib/format'

export function DashboardPage() {
  const { data: salesData, isLoading: salesLoading } = useQuery({
    queryKey: ['sales-today'],
    queryFn:  () => listSales(undefined, 1),
    refetchInterval: 30_000,
  })

  const { data: stockData } = useQuery({
    queryKey: ['stock-alerts'],
    queryFn:  () => listStock(undefined, true),
  })

  const sales      = salesData?.items ?? []
  const totalHoy   = sales.reduce((s, v) => s + v.total, 0)
  const ticketProm = sales.length ? totalHoy / sales.length : 0
  const alertCount = stockData?.total ?? 0

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-heading-24 font-semibold text-fg tracking-tight">Dashboard</h1>
        <p className="text-body-14 text-fg-secondary">Resumen del día</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          icon={<TrendingUp className="size-5" />}
          label="Ventas hoy"
          value={formatMXN(totalHoy)}
          loading={salesLoading}
          color="success"
        />
        <KpiCard
          icon={<ShoppingCart className="size-5" />}
          label="Transacciones"
          value={String(sales.length)}
          loading={salesLoading}
          color="brand"
        />
        <KpiCard
          icon={<Receipt className="size-5" />}
          label="Ticket promedio"
          value={formatMXN(ticketProm)}
          loading={salesLoading}
          color="blue"
        />
        <KpiCard
          icon={<AlertTriangle className="size-5" />}
          label="Alertas de stock"
          value={String(alertCount)}
          color={alertCount > 0 ? 'warning' : 'neutral'}
        />
      </div>

      {/* Ventas recientes */}
      <Card padding="none">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-body-14 font-semibold text-fg">Ventas recientes</h2>
          {salesLoading && <Spinner size="sm" />}
        </div>

        {sales.length === 0 && !salesLoading
          ? (
            <div className="flex flex-col items-center gap-3 py-16 text-fg-tertiary">
              <Receipt className="size-10 opacity-50" />
              <p className="text-body-14">Sin ventas registradas hoy</p>
            </div>
          )
          : (
            <div className="divide-y divide-line">
              {sales.slice(0, 10).map(sale => (
                <div key={sale.id} className="flex items-center justify-between px-5 h-[52px] hover:bg-subtle transition-colors border-t border-line">
                  <div>
                    <p className="text-small-13 font-medium text-fg">{sale.cashierName}</p>
                    <p className="text-micro-12 text-fg-tertiary">{formatDateTime(sale.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={sale.status === 'VOIDED' ? 'danger' : 'success'}>
                      {sale.status === 'VOIDED' ? 'Anulada' : 'Cerrada'}
                    </Badge>
                    <p className="font-mono text-body-14 font-semibold text-fg tabular w-24 text-right">
                      {formatMXN(sale.total)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )
        }
      </Card>
    </div>
  )
}

// ── KPI Card ───────────────────────────────────────────────────────────────
type KpiColor = 'success' | 'brand' | 'blue' | 'warning' | 'neutral'

const kpiColors: Record<KpiColor, { bg: string; icon: string; ring: string }> = {
  success: {
    bg:   'bg-success-tint',
    icon: 'text-success-solid',
    ring: 'ring-success-border',
  },
  brand: {
    bg:   'bg-brand-100',
    icon: 'text-brand-600',
    ring: 'ring-brand-200',
  },
  blue: {
    bg:   'bg-info-tint',
    icon: 'text-info-solid',
    ring: 'ring-info-border',
  },
  warning: {
    bg:   'bg-warning-tint',
    icon: 'text-warning-solid',
    ring: 'ring-warning-border',
  },
  neutral: {
    bg:   'bg-selected',
    icon: 'text-fg-secondary',
    ring: 'ring-line',
  },
}

interface KpiCardProps {
  icon:     React.ReactNode
  label:    string
  value:    string
  loading?: boolean
  color?:   KpiColor
}

function KpiCard({ icon, label, value, loading, color = 'neutral' }: KpiCardProps) {
  const c = kpiColors[color]
  return (
    <div className="bg-card rounded-lg p-5 shadow-card border border-line space-y-4">
      <div className={`inline-flex rounded-md p-2.5 ring-1 ${c.bg} ${c.icon} ${c.ring}`}>
        {icon}
      </div>
      <div>
        <p className="text-small-13 font-medium text-fg-secondary">{label}</p>
        {loading
          ? <Spinner size="sm" className="mt-2" />
          : <p className="font-sans text-heading-24 font-semibold text-fg tabular tracking-tight mt-0.5">{value}</p>
        }
      </div>
    </div>
  )
}
