import { useState, type FormEvent } from 'react'
import { useNavigate, Link } from 'react-router'
import { Store } from 'lucide-react'
import { register as apiRegister } from '@/api/auth'
import { Button } from '@/components/ui/Button'
import { Input }  from '@/components/ui/Input'
import { Field }  from '@/components/ui/Field'

const BUSINESS_TYPES = [
  { value: 'RESTAURANT', label: 'Restaurante / Café'  },
  { value: 'GROCERY',    label: 'Abarrotes / Miscelánea' },
  { value: 'RETAIL',     label: 'Ropa / Retail'       },
  { value: 'PHARMACY',   label: 'Farmacia'             },
] as const

const inputCls = 'w-full h-10 rounded-md border border-line bg-card px-3 text-small-13 text-fg placeholder:text-fg-tertiary focus:outline-none focus:border-action transition-colors'

export function RegisterPage() {
  const navigate = useNavigate()

  const [form, setForm] = useState({
    tenantName:    '',
    slug:          '',
    businessType:  'RETAIL' as 'RESTAURANT' | 'GROCERY' | 'RETAIL' | 'PHARMACY',
    ownerName:     '',
    ownerEmail:    '',
    ownerPassword: '',
  })
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')
  const [success, setSuccess] = useState(false)

  // Auto-generate slug from tenant name
  function handleTenantName(value: string) {
    const slug = value
      .toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')  // remove accents
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    setForm(f => ({ ...f, tenantName: value, slug }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (form.ownerPassword.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    setLoading(true)
    try {
      await apiRegister(form)
      setSuccess(true)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al crear la cuenta')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 bg-shell">
        <div className="w-full max-w-[400px] text-center space-y-6">
          <div
            className="mx-auto flex size-14 items-center justify-center rounded-xl shadow-raised"
            style={{ background: 'linear-gradient(135deg, var(--color-brand-500) 0%, var(--color-brand-600) 100%)' }}
          >
            <Store className="size-7 text-white" />
          </div>
          <div>
            <h1 className="text-heading-24 font-semibold text-fg">¡Negocio registrado!</h1>
            <p className="mt-2 text-body-14 text-fg-secondary">
              Tu cuenta fue creada exitosamente. Ya puedes iniciar sesión con el slug{' '}
              <span className="font-mono font-medium text-fg">{form.slug}</span>.
            </p>
          </div>
          <Button variant="primary" fullWidth size="lg" onClick={() => navigate('/login')}>
            Ir al inicio de sesión
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 bg-shell">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(0,92,230,0.10) 0%, transparent 65%)',
        }}
      />

      <div className="relative w-full max-w-[440px]">
        {/* Logo */}
        <div className="mb-8 flex flex-col items-center gap-4">
          <div
            className="flex size-14 items-center justify-center rounded-xl shadow-raised"
            style={{ background: 'linear-gradient(135deg, var(--color-brand-500) 0%, var(--color-brand-600) 100%)' }}
          >
            <Store className="size-7 text-white" />
          </div>
          <div className="text-center">
            <h1 className="text-heading-24 font-semibold text-fg tracking-tight">Crear negocio</h1>
            <p className="mt-1 text-body-14 text-fg-secondary">Registra tu negocio en el sistema POS</p>
          </div>
        </div>

        {/* Formulario */}
        <div className="bg-card rounded-2xl p-8 shadow-modal border border-line space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Tipo de negocio */}
            <div className="space-y-1.5">
              <label className="text-small-13 font-medium text-fg">Tipo de negocio <span className="text-danger-text">*</span></label>
              <select
                value={form.businessType}
                onChange={e => setForm(f => ({ ...f, businessType: e.target.value as typeof f.businessType }))}
                className={inputCls}
              >
                {BUSINESS_TYPES.map(t => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>

            <Field label="Nombre del negocio" required>
              <Input
                type="text"
                placeholder="Mi Tienda"
                value={form.tenantName}
                onChange={e => handleTenantName(e.target.value)}
                required
              />
            </Field>

            <div className="space-y-1.5">
              <label className="text-small-13 font-medium text-fg">
                Slug (URL)
                <span className="ml-1.5 text-micro-12 font-normal text-fg-tertiary">identificador único, solo letras y guiones</span>
              </label>
              <div className="flex items-center gap-0">
                <span className="flex h-10 items-center rounded-l-md border border-r-0 border-line bg-subtle px-3 text-small-13 text-fg-tertiary select-none">
                  pos/
                </span>
                <input
                  type="text"
                  value={form.slug}
                  onChange={e => setForm(f => ({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))}
                  className="h-10 min-w-0 flex-1 rounded-r-md border border-line bg-card px-3 text-small-13 text-fg focus:outline-none focus:border-action transition-colors"
                  placeholder="mi-tienda"
                  required
                />
              </div>
            </div>

            <div className="border-t border-line pt-4 space-y-4">
              <p className="text-small-13 font-semibold text-fg">Datos del propietario</p>

              <Field label="Nombre completo" required>
                <Input
                  type="text"
                  placeholder="Juan García"
                  value={form.ownerName}
                  onChange={e => setForm(f => ({ ...f, ownerName: e.target.value }))}
                  autoComplete="name"
                  required
                />
              </Field>

              <Field label="Correo electrónico" required>
                <Input
                  type="email"
                  placeholder="juan@mitienda.com"
                  value={form.ownerEmail}
                  onChange={e => setForm(f => ({ ...f, ownerEmail: e.target.value }))}
                  autoComplete="email"
                  required
                />
              </Field>

              <Field label="Contraseña" required>
                <Input
                  type="password"
                  placeholder="Mínimo 8 caracteres"
                  value={form.ownerPassword}
                  onChange={e => setForm(f => ({ ...f, ownerPassword: e.target.value }))}
                  autoComplete="new-password"
                  required
                />
              </Field>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-md bg-danger-tint px-3.5 py-3 border border-danger-border">
                <span className="mt-px shrink-0 text-danger-solid">⚠</span>
                <p className="text-small-13 text-danger-text">{error}</p>
              </div>
            )}

            <Button type="submit" fullWidth loading={loading} size="lg" className="h-12 mt-1">
              Crear negocio
            </Button>
          </form>
        </div>

        <p className="mt-5 text-center text-micro-12 text-fg-tertiary">
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="text-brand-600 hover:underline font-medium">
            Iniciar sesión
          </Link>
        </p>
      </div>
    </div>
  )
}
