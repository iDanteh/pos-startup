import { useState, type FormEvent } from 'react'
import { useNavigate, Link } from 'react-router'
import { Store } from 'lucide-react'
import { login as apiLogin } from '@/api/auth'
import { useAuthStore } from './authStore'
import { Button } from '@/components/ui/Button'
import { Input }  from '@/components/ui/Input'
import { Field }  from '@/components/ui/Field'

export function LoginPage() {
  const navigate     = useNavigate()
  const storeLogin   = useAuthStore(s => s.login)

  const [slug,     setSlug]     = useState('')
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await apiLogin(slug.trim(), email.trim(), password)
      storeLogin(res.accessToken, {
        tenantId:    res.tenantId,
        userId:      res.userId,
        name:        res.userName,
        permissions: res.permissions,
      })
      navigate('/pos', { replace: true })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al iniciar sesión')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 bg-shell">
      {/* Fondo degradado sutil */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(0,92,230,0.10) 0%, transparent 65%)',
        }}
      />

      {/* Decoración — círculo difuso en la esquina */}
      <div
        className="pointer-events-none absolute -right-32 -top-32 size-[480px] rounded-full opacity-20"
        style={{
          background: 'radial-gradient(circle, rgba(59,149,255,0.4) 0%, transparent 70%)',
        }}
      />

      <div className="relative w-full max-w-[400px]">

        {/* Logo + bienvenida */}
        <div className="mb-8 flex flex-col items-center gap-4">
          <div
            className="flex size-14 items-center justify-center rounded-xl shadow-raised"
            style={{ background: 'linear-gradient(135deg, var(--color-brand-500) 0%, var(--color-brand-600) 100%)' }}
          >
            <Store className="size-7 text-white" />
          </div>
          <div className="text-center">
            <h1 className="text-heading-24 font-semibold text-fg tracking-tight">Bienvenido</h1>
            <p className="mt-1 text-body-14 text-fg-secondary">Ingresa a tu sistema POS</p>
          </div>
        </div>

        {/* Card del formulario */}
        <div className="max-w-[400px] w-full bg-card rounded-2xl p-8 shadow-modal border border-line space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Negocio (slug)" required>
              <Input
                type="text"
                placeholder="mi-tienda"
                value={slug}
                onChange={e => setSlug(e.target.value)}
                autoComplete="organization"
                required
              />
            </Field>

            <Field label="Correo electrónico" required>
              <Input
                type="email"
                placeholder="cajero@negocio.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </Field>

            <Field label="Contraseña" required>
              <Input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </Field>

            {error && (
              <div className="flex items-start gap-2.5 rounded-md bg-danger-tint px-3.5 py-3 border border-danger-border">
                <span className="mt-px shrink-0 text-danger-solid">⚠</span>
                <p className="text-small-13 text-danger-text">{error}</p>
              </div>
            )}

            <Button type="submit" fullWidth loading={loading} size="lg" className="h-12 mt-1">
              Iniciar sesión
            </Button>
          </form>
        </div>

        <p className="mt-5 text-center text-micro-12 text-fg-tertiary">
          ¿No tienes cuenta?{' '}
          <Link to="/register" className="text-brand-600 hover:underline font-medium">
            Registrar negocio
          </Link>
        </p>
      </div>
    </div>
  )
}
