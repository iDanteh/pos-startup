import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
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
    <div className="flex min-h-screen items-center justify-center bg-shell px-4">
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-20 bg-neutral-900">
            <Store className="size-6 text-accent" />
          </div>
          <div className="text-center">
            <h1 className="text-heading-24 font-semibold text-fg">Bienvenido</h1>
            <p className="text-body-14 text-fg-secondary">Ingresa a tu sistema POS</p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="rounded-20 bg-card p-6 shadow-raised-8 border border-line space-y-4">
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
            <p className="rounded-12 bg-danger-tint px-3 py-2 text-small-13 text-danger-text border border-danger-border">
              {error}
            </p>
          )}

          <Button type="submit" fullWidth loading={loading} size="lg" className="mt-2">
            Iniciar sesión
          </Button>
        </form>

        <p className="mt-4 text-center text-small-12 text-fg-tertiary">
          Sistema POS • v0.1.0
        </p>
      </div>
    </div>
  )
}
