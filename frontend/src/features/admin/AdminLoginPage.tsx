import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Shield } from 'lucide-react'
import { listTenants } from '@/api/admin'
import { Button } from '@/components/ui/Button'

export function AdminLoginPage() {
  const navigate = useNavigate()
  const [secret,  setSecret]  = useState('')
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    // Temporarily store the secret to test it
    sessionStorage.setItem('admin_secret', secret)
    try {
      await listTenants()  // Will 401 if secret is wrong
      navigate('/admin', { replace: true })
    } catch {
      sessionStorage.removeItem('admin_secret')
      setError('Clave de administrador incorrecta.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-shell px-4">
      <div className="w-full max-w-[360px]">
        <div className="mb-8 flex flex-col items-center gap-4">
          <div className="flex size-14 items-center justify-center rounded-xl bg-action shadow-raised">
            <Shield className="size-7 text-white" />
          </div>
          <div className="text-center">
            <h1 className="text-heading-24 font-semibold text-fg tracking-tight">Administración</h1>
            <p className="mt-1 text-body-14 text-fg-secondary">Acceso restringido al panel de control</p>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-8 shadow-modal border border-line">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-small-13 font-medium text-fg">Clave de administrador</label>
              <input
                type="password"
                autoFocus
                value={secret}
                onChange={e => setSecret(e.target.value)}
                className="w-full h-10 rounded-md border border-line bg-card px-3 text-small-13 text-fg placeholder:text-fg-tertiary focus:outline-none focus:border-action transition-colors"
                placeholder="••••••••••••••••"
                required
              />
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-md bg-danger-tint px-3.5 py-3 border border-danger-border">
                <span className="mt-px shrink-0 text-danger-solid">⚠</span>
                <p className="text-small-13 text-danger-text">{error}</p>
              </div>
            )}

            <Button type="submit" fullWidth loading={loading} size="lg" className="h-12">
              Entrar
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
