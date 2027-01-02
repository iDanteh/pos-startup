import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Store, Receipt, Puzzle, Globe, CheckCircle2, AlertCircle,
  UtensilsCrossed, Truck, MonitorSmartphone,
} from 'lucide-react'
import { getSettings, patchSettings, type PatchSettingsDto } from '@/api/settings'
import { Button }  from '@/components/ui/Button'
import { Card }    from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { cn }      from '@/lib/cn'

// ── Opciones de zona horaria México ───────────────────────────────────────────
const TIMEZONES = [
  { value: 'America/Mexico_City',  label: 'Ciudad de México (UTC-6)' },
  { value: 'America/Cancun',       label: 'Cancún (UTC-5)'           },
  { value: 'America/Monterrey',    label: 'Monterrey (UTC-6)'        },
  { value: 'America/Chihuahua',    label: 'Chihuahua (UTC-7)'        },
  { value: 'America/Hermosillo',   label: 'Hermosillo (UTC-7)'       },
  { value: 'America/Tijuana',      label: 'Tijuana (UTC-8)'          },
]

const BUSINESS_LABELS: Record<string, string> = {
  RESTAURANT: 'Restaurante',
  GROCERY:    'Abarrotes',
  RETAIL:     'Retail',
  PHARMACY:   'Farmacia',
}

// ── Módulos disponibles ───────────────────────────────────────────────────────
const MODULES = [
  {
    id:    'TABLES' as const,
    icon:  UtensilsCrossed,
    label: 'Restaurante',
    desc:  'Mesas, órdenes, comandas y pantalla de cocina (KDS)',
  },
  {
    id:    'KITCHEN' as const,
    icon:  MonitorSmartphone,
    label: 'Cocina independiente',
    desc:  'KDS para establecimientos sin gestión de mesas',
  },
  {
    id:    'DELIVERY' as const,
    icon:  Truck,
    label: 'Delivery',
    desc:  'Órdenes a domicilio (próximamente)',
    disabled: true,
  },
]

// ── SettingsPage ──────────────────────────────────────────────────────────────
export function SettingsPage() {
  const qc = useQueryClient()

  const { data: settings, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn:  getSettings,
  })

  const mut = useMutation({
    mutationFn: patchSettings,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] })
      setSaveStatus('saved')
      setTimeout(() => setSaveStatus('idle'), 2500)
    },
    onError: () => setSaveStatus('error'),
  })

  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved' | 'error'>('idle')

  // Estado local del formulario — se sincroniza cuando llegan los datos
  const [form, setForm] = useState<{
    name:           string
    rfc:            string
    phone:          string
    taxRatePct:     string   // 16 (no 0.16) — más natural para el usuario
    invoiceEnabled: boolean
    modules:        string[]
    timezone:       string
  }>({
    name: '', rfc: '', phone: '',
    taxRatePct: '16', invoiceEnabled: false,
    modules: [], timezone: 'America/Mexico_City',
  })

  useEffect(() => {
    if (!settings) return
    setForm({
      name:           settings.name,
      rfc:            settings.rfc  ?? '',
      phone:          settings.phone ?? '',
      taxRatePct:     String(Math.round(settings.taxRate * 100)),
      invoiceEnabled: settings.invoiceEnabled,
      modules:        settings.modules,
      timezone:       settings.timezone,
    })
  }, [settings])

  function toggleModule(id: string) {
    setForm(f => ({
      ...f,
      modules: f.modules.includes(id)
        ? f.modules.filter(m => m !== id)
        : [...f.modules, id],
    }))
  }

  function handleSave() {
    setSaveStatus('idle')
    const taxNum = parseFloat(form.taxRatePct)
    const patch: PatchSettingsDto = {
      name:           form.name.trim() || undefined,
      rfc:            form.rfc.trim()  || null,
      phone:          form.phone.trim() || null,
      taxRate:        isNaN(taxNum) ? undefined : taxNum / 100,
      invoiceEnabled: form.invoiceEnabled,
      modules:        form.modules as ('TABLES' | 'KITCHEN' | 'DELIVERY')[],
      timezone:       form.timezone,
    }
    mut.mutate(patch)
  }

  if (isLoading) {
    return <div className="flex h-full items-center justify-center"><Spinner size="lg" /></div>
  }

  return (
    <div className="p-6 max-w-2xl space-y-6">

      {/* Header */}
      <div>
        <h1 className="text-heading-24 font-semibold text-fg tracking-tight">Configuración</h1>
        <p className="text-body-14 text-fg-secondary">
          {BUSINESS_LABELS[settings?.businessType ?? ''] ?? settings?.businessType}
          {' · '}
          <span className="font-mono text-micro-12">{settings?.slug}</span>
        </p>
      </div>

      {/* ── Datos del negocio ─────────────────────────────── */}
      <Section icon={Store} title="Datos del negocio">
        <Field label="Nombre del negocio">
          <input
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            className={inputCls}
            placeholder="Mi Negocio"
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="RFC" hint="opcional">
            <input
              value={form.rfc}
              onChange={e => setForm(f => ({ ...f, rfc: e.target.value.toUpperCase() }))}
              className={inputCls}
              placeholder="XAXX010101000"
              maxLength={13}
            />
          </Field>
          <Field label="Teléfono" hint="opcional">
            <input
              value={form.phone}
              onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
              className={inputCls}
              placeholder="55 1234 5678"
            />
          </Field>
        </div>
      </Section>

      {/* ── Configuración fiscal ──────────────────────────── */}
      <Section icon={Receipt} title="Configuración fiscal">
        <div className="grid grid-cols-2 gap-4">
          <Field label="IVA (%)" hint="aplicado a todas las ventas">
            <div className="relative">
              <input
                type="number"
                min={0}
                max={30}
                step={1}
                value={form.taxRatePct}
                onChange={e => setForm(f => ({ ...f, taxRatePct: e.target.value }))}
                className={cn(inputCls, 'pr-7')}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-small-13 text-fg-tertiary">%</span>
            </div>
          </Field>
          <Field label="Zona horaria">
            <select
              value={form.timezone}
              onChange={e => setForm(f => ({ ...f, timezone: e.target.value }))}
              className={inputCls}
            >
              {TIMEZONES.map(tz => (
                <option key={tz.value} value={tz.value}>{tz.label}</option>
              ))}
            </select>
          </Field>
        </div>

        <Toggle
          checked={form.invoiceEnabled}
          onChange={v => setForm(f => ({ ...f, invoiceEnabled: v }))}
          label="Facturación electrónica (CFDI)"
          desc="Habilita la generación de facturas digitales"
          badge="Próximamente"
          disabled
        />
      </Section>

      {/* ── Módulos ───────────────────────────────────────── */}
      <Section icon={Puzzle} title="Módulos activos">
        <p className="text-small-13 text-fg-secondary -mt-1">
          Activa solo los módulos que usas. Puedes cambiarlos en cualquier momento.
        </p>
        <div className="space-y-3 mt-1">
          {MODULES.map(mod => {
            const Icon    = mod.icon
            const active  = form.modules.includes(mod.id)
            return (
              <button
                key={mod.id}
                type="button"
                disabled={mod.disabled}
                onClick={() => !mod.disabled && toggleModule(mod.id)}
                className={cn(
                  'w-full flex items-start gap-3 rounded-lg border p-4 text-left transition-all',
                  mod.disabled  && 'opacity-50 cursor-not-allowed',
                  !mod.disabled && active   && 'border-action bg-brand-50',
                  !mod.disabled && !active  && 'border-line bg-card hover:border-action/50 hover:bg-subtle',
                )}
              >
                <div className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-lg mt-0.5',
                  active ? 'bg-action text-white' : 'bg-subtle text-fg-secondary',
                )}>
                  <Icon className="size-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={cn('text-small-13 font-semibold', active ? 'text-action' : 'text-fg')}>
                      {mod.label}
                    </p>
                    {mod.disabled && (
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-micro-12 text-fg-tertiary border border-neutral-200">
                        Próximamente
                      </span>
                    )}
                  </div>
                  <p className="text-micro-12 text-fg-tertiary mt-0.5">{mod.desc}</p>
                </div>
                <div className={cn(
                  'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-all',
                  active ? 'border-action bg-action' : 'border-line bg-card',
                )}>
                  {active && <div className="size-2 rounded-full bg-white" />}
                </div>
              </button>
            )
          })}
        </div>
      </Section>

      {/* ── Plan activo (solo lectura) ─────────────────────── */}
      <Section icon={Globe} title="Plan de suscripción">
        <div className="flex items-center justify-between rounded-lg border border-line bg-subtle px-4 py-3">
          <div>
            <p className="text-small-13 font-semibold text-fg">{settings?.plan ?? '—'}</p>
            <p className="text-micro-12 text-fg-tertiary capitalize">{settings?.planStatus?.toLowerCase()}</p>
          </div>
          <span className="rounded-full bg-success-50 border border-success-200 px-3 py-1 text-micro-12 font-semibold text-success-700">
            Activo
          </span>
        </div>
        <p className="text-micro-12 text-fg-tertiary">
          Para cambiar de plan contacta a soporte.
        </p>
      </Section>

      {/* ── Botón guardar ─────────────────────────────────── */}
      <div className="flex items-center gap-4 pt-2">
        <Button variant="primary" onClick={handleSave} loading={mut.isPending}>
          Guardar cambios
        </Button>

        {saveStatus === 'saved' && (
          <span className="flex items-center gap-1.5 text-small-13 text-success-700">
            <CheckCircle2 className="size-4" />Guardado
          </span>
        )}
        {saveStatus === 'error' && (
          <span className="flex items-center gap-1.5 text-small-13 text-danger-text">
            <AlertCircle className="size-4" />Error al guardar
          </span>
        )}
      </div>
    </div>
  )
}

// ── Componentes auxiliares ────────────────────────────────────────────────────

function Section({
  icon: Icon, title, children,
}: {
  icon: React.ElementType; title: string; children: React.ReactNode
}) {
  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center gap-2.5 pb-1 border-b border-line">
        <Icon className="size-4 text-fg-secondary" />
        <h2 className="text-small-13 font-semibold text-fg">{title}</h2>
      </div>
      {children}
    </Card>
  )
}

function Field({
  label, hint, children,
}: {
  label: string; hint?: string; children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-small-13 font-medium text-fg">
        {label}
        {hint && <span className="ml-1.5 text-micro-12 font-normal text-fg-tertiary">{hint}</span>}
      </label>
      {children}
    </div>
  )
}

function Toggle({
  checked, onChange, label, desc, badge, disabled,
}: {
  checked:  boolean
  onChange: (v: boolean) => void
  label:    string
  desc?:    string
  badge?:   string
  disabled?: boolean
}) {
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-4 rounded-lg border border-line p-4',
        disabled && 'opacity-50',
      )}
    >
      <div>
        <div className="flex items-center gap-2">
          <p className="text-small-13 font-medium text-fg">{label}</p>
          {badge && (
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-micro-12 text-fg-tertiary border border-neutral-200">
              {badge}
            </span>
          )}
        </div>
        {desc && <p className="text-micro-12 text-fg-tertiary mt-0.5">{desc}</p>}
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 shrink-0 h-5 w-9 rounded-full border-2 transition-all',
          checked ? 'bg-action border-action' : 'bg-line border-line',
          disabled ? 'cursor-not-allowed' : 'cursor-pointer',
        )}
      >
        <span className={cn(
          'absolute top-0 size-3.5 rounded-full bg-white shadow-sm transition-all',
          checked ? 'left-[18px]' : 'left-0',
        )} />
      </button>
    </div>
  )
}

const inputCls = 'w-full h-9 rounded-md border border-line bg-card px-3 text-small-13 text-fg placeholder:text-fg-tertiary focus:outline-none focus:border-action transition-colors'
