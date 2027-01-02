import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Shield, Store, Users, Power, LogOut } from 'lucide-react'
import { listTenants, setTenantActive, type TenantDto } from '@/api/admin'
import { Spinner } from '@/components/ui/Spinner'
import { Badge }   from '@/components/ui/Badge'
import { cn }      from '@/lib/cn'

const BUSINESS_LABELS: Record<string, string> = {
  RESTAURANT: 'Restaurante',
  GROCERY:    'Abarrotes',
  RETAIL:     'Retail',
  PHARMACY:   'Farmacia',
}

const PLAN_VARIANT: Record<string, 'success' | 'warning' | 'default'> = {
  ENTERPRISE: 'success',
  PRO:        'success',
  FREE:       'default',
}

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'danger' | 'default'> = {
  ACTIVE:    'success',
  TRIAL:     'warning',
  PAST_DUE:  'danger',
  CANCELLED: 'default',
}

export function AdminPage() {
  const qc = useQueryClient()
  const { data: tenants = [], isLoading } = useQuery({
    queryKey: ['admin', 'tenants'],
    queryFn:  listTenants,
  })

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      setTenantActive(id, isActive),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'tenants'] }),
  })

  function logout() {
    sessionStorage.removeItem('admin_secret')
    window.location.href = '/admin/login'
  }

  const active   = tenants.filter(t => t.isActive).length
  const total    = tenants.length

  return (
    <div className="min-h-screen bg-shell">
      {/* Top bar */}
      <header className="flex h-14 items-center justify-between border-b border-line bg-card px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex size-7 items-center justify-center rounded-md bg-action">
            <Shield className="size-3.5 text-white" />
          </div>
          <span className="text-small-13 font-semibold text-fg">Panel de Administración</span>
        </div>
        <button
          onClick={logout}
          className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-small-13 text-fg-secondary hover:bg-subtle transition-colors"
        >
          <LogOut className="size-3.5" />Salir
        </button>
      </header>

      <main className="p-6 max-w-5xl mx-auto space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <StatCard label="Total negocios" value={total} />
          <StatCard label="Activos" value={active} />
          <StatCard label="Inactivos" value={total - active} />
        </div>

        {/* Tabla */}
        <div className="rounded-xl border border-line bg-card overflow-hidden">
          <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_80px] gap-4 border-b border-line px-5 h-10 items-center bg-subtle text-micro-12 font-semibold text-fg-tertiary uppercase tracking-wide">
            <span>Negocio</span>
            <span>Tipo</span>
            <span>Plan</span>
            <span>Estado</span>
            <span className="flex items-center gap-1"><Users className="size-3" />Usuarios</span>
            <span>Activo</span>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-12"><Spinner size="lg" /></div>
          ) : tenants.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-fg-tertiary">
              <Store className="size-8" />
              <p className="text-body-14">Sin negocios registrados</p>
            </div>
          ) : (
            tenants.map(t => (
              <TenantRow
                key={t.id}
                tenant={t}
                onToggle={() => toggleMut.mutate({ id: t.id, isActive: !t.isActive })}
                toggling={toggleMut.isPending && toggleMut.variables?.id === t.id}
              />
            ))
          )}
        </div>
      </main>
    </div>
  )
}

function TenantRow({
  tenant: t,
  onToggle,
  toggling,
}: {
  tenant:   TenantDto
  onToggle: () => void
  toggling: boolean
}) {
  return (
    <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_80px] gap-4 items-center border-b border-line px-5 h-[56px] last:border-0 hover:bg-subtle transition-colors">
      <div className="min-w-0">
        <p className="truncate text-body-14 font-medium text-fg">{t.name}</p>
        <p className="text-micro-12 text-fg-tertiary font-mono">{t.slug}</p>
      </div>
      <p className="text-small-13 text-fg-secondary">{BUSINESS_LABELS[t.businessType] ?? t.businessType}</p>
      <Badge variant={PLAN_VARIANT[t.plan] ?? 'default'}>{t.plan}</Badge>
      <Badge variant={STATUS_VARIANT[t.planStatus] ?? 'default'}>{t.planStatus}</Badge>
      <p className="text-small-13 text-fg tabular-nums">{t.userCount}</p>
      <button
        onClick={onToggle}
        disabled={toggling}
        className={cn(
          'flex items-center gap-1.5 rounded-md px-2 py-1 text-micro-12 font-semibold transition-colors',
          t.isActive
            ? 'bg-success-50 text-success-700 hover:bg-success-100'
            : 'bg-neutral-100 text-fg-tertiary hover:bg-neutral-200',
          toggling && 'opacity-50 cursor-not-allowed',
        )}
      >
        <Power className="size-3" />
        {t.isActive ? 'ON' : 'OFF'}
      </button>
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-line bg-card p-4">
      <p className="text-micro-12 text-fg-tertiary uppercase tracking-wide">{label}</p>
      <p className="mt-1 text-heading-24 font-semibold text-fg tabular-nums">{value}</p>
    </div>
  )
}
