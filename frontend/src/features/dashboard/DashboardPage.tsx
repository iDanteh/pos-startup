import { useQuery } from '@tanstack/react-query'
import { TrendingUp, ShoppingCart, Package, AlertTriangle } from 'lucide-react'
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
    refetchInterval: 30_000,  // actualiza cada 30s
  })

  const { data: stockData } = useQuery({
    queryKey: ['stock-alerts'],
    queryFn:  () => listStock(undefined, true),
  })

  const sales       = salesData?.items ?? []
  const totalHoy    = sales.reduce((s, v) => s + v.total,  0)
  const ticketProm  = sales.length ? totalHoy / sales.length : 0
  const alertCount  = stockData?.total ?? 0

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-heading-28 font-semibold text-fg">Dashboard</h1>
        <p className="text-body-14 text-fg-secondary">Resumen del día</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard
          icon={<TrendingUp className="size-5" />}
          label="Ventas hoy"
          value={formatMXN(totalHoy)}
          loading={salesLoading}
          variant="success"
        />
        <KpiCard
          icon={<ShoppingCart className="size-5" />}
          label="Transacciones"
          value={String(sales.length)}
          loading={salesLoading}
        />
        <KpiCard
          icon={<TrendingUp className="size-5" />}
          label="Ticket promedio"
          value={formatMXN(ticketProm)}
          loading={salesLoading}
        />
        <KpiCard
          icon={<AlertTriangle className="size-5" />}
          label="Alertas de stock"
          value={String(alertCount)}
          variant={alertCount > 0 ? 'warning' : 'default'}
        />
      </div>

      {/* Ventas recientes */}
      <Card padding="none">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-body-15 font-semibold text-fg">Ventas recientes</h2>
          {salesLoading && <Spinner size="sm" />}
        </div>
        {sales.length === 0 && !salesLoading
          ? (
            <div className="flex flex-col items-center gap-2 py-12 text-fg-tertiary">
              <Package className="size-8" />
              <p className="text-body-14">Sin ventas hoy</p>
            </div>
          )
          : (
            <div className="divide-y divide-line">
              {sales.slice(0, 10).map(sale => (
                <div key={sale.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-small-13 font-medium text-fg">{sale.cashierName}</p>
                    <p className="text-small-12 text-fg-secondary">{formatDateTime(sale.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-body-14 font-semibold text-fg tabular">{formatMXN(sale.total)}</p>
                    <Badge variant={sale.status === 'VOIDED' ? 'danger' : 'success'} className="text-small-12">
                      {sale.status === 'VOIDED' ? 'Anulada' : 'Cerrada'}
                    </Badge>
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

interface KpiCardProps {
  icon:    React.ReactNode
  label:   string
  value:   string
  loading?: boolean
  variant?: 'default' | 'success' | 'warning'
}

function KpiCard({ icon, label, value, loading, variant = 'default' }: KpiCardProps) {
  const colors = {
    default: 'bg-selected text-fg-secondary',
    success: 'bg-success-tint text-success-text',
    warning: 'bg-warning-tint text-warning-text',
  }
  return (
    <Card className="space-y-3">
      <div className={`inline-flex rounded-12 p-2.5 ${colors[variant]}`}>{icon}</div>
      <div>
        <p className="text-small-13 text-fg-secondary">{label}</p>
        {loading
          ? <Spinner size="sm" className="mt-1" />
          : <p className="font-mono text-heading-24 font-semibold text-fg tabular">{value}</p>
        }
      </div>
    </Card>
  )
}
