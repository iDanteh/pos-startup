import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { UserPlus, Shield, MoreVertical, CheckCircle2, XCircle } from 'lucide-react'
import {
  listUsers, listRoles, createUser, updateUser, deleteUser,
  type RoleDto,
} from '@/api/users'
import { Button }  from '@/components/ui/Button'
import { Card }    from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { cn }      from '@/lib/cn'

// ── Role badge colors ─────────────────────────────────────────────────────────
const ROLE_COLOR: Record<string, string> = {
  OWNER:   'bg-brand-100 text-brand-700 border-brand-200',
  MANAGER: 'bg-purple-100 text-purple-700 border-purple-200',
  CASHIER: 'bg-amber-100 text-amber-700 border-amber-200',
  WAITER:  'bg-sky-100 text-sky-700 border-sky-200',
  KITCHEN: 'bg-orange-100 text-orange-700 border-orange-200',
}
function roleBadge(name: string) {
  return ROLE_COLOR[name] ?? 'bg-neutral-100 text-neutral-700 border-neutral-200'
}

// ── UsersPage ─────────────────────────────────────────────────────────────────
export function UsersPage() {
  const qc = useQueryClient()
  const [showCreate, setShowCreate] = useState(false)
  const [menuId,     setMenuId]     = useState<string | null>(null)

  const { data: usersData, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn:  listUsers,
  })

  const { data: roles = [] } = useQuery({
    queryKey: ['roles'],
    queryFn:  listRoles,
  })

  const users = usersData?.items ?? []

  const toggleActiveMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      updateUser(id, { isActive }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      setMenuId(null)
    },
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteUser(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] })
      setMenuId(null)
    },
  })

  return (
    <div className="p-6 space-y-5">

      {/* Header */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-heading-24 font-semibold text-fg tracking-tight">Usuarios</h1>
          <p className="text-body-14 text-fg-secondary">
            {users.length} {users.length === 1 ? 'usuario' : 'usuarios'} en tu negocio
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setShowCreate(true)}>
          <UserPlus className="size-4 mr-1.5" />Nuevo usuario
        </Button>
      </div>

      {/* Tabla */}
      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner size="lg" /></div>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-line bg-subtle">
                <th className="px-4 py-3 text-left text-micro-12 font-semibold text-fg-secondary uppercase tracking-wide">Usuario</th>
                <th className="px-4 py-3 text-left text-micro-12 font-semibold text-fg-secondary uppercase tracking-wide">Rol</th>
                <th className="px-4 py-3 text-left text-micro-12 font-semibold text-fg-secondary uppercase tracking-wide">Estado</th>
                <th className="px-4 py-3 text-left text-micro-12 font-semibold text-fg-secondary uppercase tracking-wide">Registro</th>
                <th className="px-4 py-3 w-10" />
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user.id} className="border-b border-line/60 last:border-0 hover:bg-subtle/50 transition-colors">
                  {/* Nombre + email */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-small-13 font-semibold text-brand-700">
                        {user.name[0]?.toUpperCase()}
                      </div>
                      <div>
                        <p className="text-small-13 font-medium text-fg">{user.name}</p>
                        <p className="text-micro-12 text-fg-tertiary">{user.email}</p>
                      </div>
                    </div>
                  </td>

                  {/* Rol */}
                  <td className="px-4 py-3">
                    <span className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-micro-12 font-semibold',
                      roleBadge(user.roleName),
                    )}>
                      {user.roleIsSystem && <Shield className="size-2.5" />}
                      {user.roleName}
                    </span>
                  </td>

                  {/* Estado */}
                  <td className="px-4 py-3">
                    {user.isActive ? (
                      <span className="inline-flex items-center gap-1.5 text-small-13 text-success-700">
                        <CheckCircle2 className="size-3.5" />Activo
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-small-13 text-fg-tertiary">
                        <XCircle className="size-3.5" />Inactivo
                      </span>
                    )}
                  </td>

                  {/* Fecha */}
                  <td className="px-4 py-3 text-small-13 text-fg-secondary">
                    {new Date(user.createdAt).toLocaleDateString('es-MX')}
                  </td>

                  {/* Menú acciones */}
                  <td className="px-4 py-3">
                    {!user.roleIsSystem && (
                      <div className="relative">
                        <button
                          onClick={() => setMenuId(menuId === user.id ? null : user.id)}
                          className="flex size-7 items-center justify-center rounded-md text-fg-tertiary hover:bg-selected hover:text-fg transition-colors"
                        >
                          <MoreVertical className="size-4" />
                        </button>

                        {menuId === user.id && (
                          <div className="absolute right-0 top-8 z-20 w-44 rounded-lg border border-line bg-card shadow-lg py-1">
                            <button
                              onClick={() => toggleActiveMut.mutate({ id: user.id, isActive: !user.isActive })}
                              disabled={toggleActiveMut.isPending}
                              className="w-full px-3 py-2 text-left text-small-13 text-fg hover:bg-subtle transition-colors"
                            >
                              {user.isActive ? 'Desactivar usuario' : 'Reactivar usuario'}
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`¿Eliminar a ${user.name}? Esta acción no se puede deshacer.`)) {
                                  deleteMut.mutate(user.id)
                                }
                              }}
                              disabled={deleteMut.isPending}
                              className="w-full px-3 py-2 text-left text-small-13 text-danger-text hover:bg-red-50 transition-colors"
                            >
                              Eliminar usuario
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {users.length === 0 && (
            <div className="flex flex-col items-center gap-3 py-16 text-fg-secondary">
              <UserPlus className="size-10 opacity-40" />
              <p className="text-body-14">Aún no hay usuarios. Crea el primero.</p>
            </div>
          )}
        </Card>
      )}

      {/* Modal crear usuario */}
      {showCreate && (
        <CreateUserModal
          roles={roles.filter(r => !r.isSystem)}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            qc.invalidateQueries({ queryKey: ['users'] })
            setShowCreate(false)
          }}
        />
      )}

      {/* Cerrar menú al hacer clic fuera */}
      {menuId && (
        <div className="fixed inset-0 z-10" onClick={() => setMenuId(null)} />
      )}
    </div>
  )
}

// ── CreateUserModal ───────────────────────────────────────────────────────────
function CreateUserModal({
  roles,
  onClose,
  onCreated,
}: {
  roles:     RoleDto[]
  onClose:   () => void
  onCreated: () => void
}) {
  const [error,    setError]    = useState('')
  const [roleId,   setRoleId]   = useState('')

  const mut = useMutation({
    mutationFn: createUser,
    onSuccess:  onCreated,
    onError:    (e: Error) => setError(e.message),
  })

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    mut.mutate({
      name:     fd.get('name')     as string,
      email:    fd.get('email')    as string,
      password: fd.get('password') as string,
      roleId,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl border border-line bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-body-14 font-semibold text-fg">Nuevo usuario</h2>
          <button onClick={onClose} className="text-fg-tertiary hover:text-fg transition-colors text-xl leading-none">×</button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <Field label="Nombre completo">
            <input name="name" required minLength={2} placeholder="Ana García" className={inputCls} />
          </Field>

          <Field label="Correo electrónico">
            <input name="email" type="email" required placeholder="ana@mi-negocio.mx" className={inputCls} />
          </Field>

          <Field label="Contraseña temporal" hint="El usuario podrá cambiarla (próximamente)">
            <input name="password" type="password" required minLength={6} placeholder="Mínimo 6 caracteres" className={inputCls} />
          </Field>

          <Field label="Rol">
            <select
              required
              value={roleId}
              onChange={e => setRoleId(e.target.value)}
              className={inputCls}
            >
              <option value="">Selecciona un rol…</option>
              {roles.map(r => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </Field>

          <RoleHint roles={roles} selectedId={roleId} />

          {error && (
            <p className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-small-13 text-danger-text">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={onClose}>Cancelar</Button>
            <Button variant="primary" type="submit" loading={mut.isPending}>Crear usuario</Button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── RoleHint — muestra permisos del rol seleccionado en tiempo real ────────────
function RoleHint({ roles, selectedId }: { roles: RoleDto[]; selectedId: string }) {
  const role = roles.find(r => r.id === selectedId)

  const PERM_LABELS: Record<string, string> = {
    'sales:create':        'Crear ventas',
    'sales:refund':        'Anular ventas',
    'sales:discount':      'Aplicar descuentos',
    'products:manage':     'Ver productos',
    'inventory:read':      'Ver inventario',
    'inventory:write':     'Ajustar inventario',
    'reports:view':        'Ver reportes',
    'restaurant:read':     'Ver mesas',
    'restaurant:create':   'Órdenes y comandas',
    'restaurant:kitchen':  'Pantalla de cocina (KDS)',
    'accounting:view':     'Ver contabilidad',
    'users:manage':        'Gestionar usuarios',
    'config:manage':       'Configuración',
  }

  return (
    <>
      {role && role.permissions.length > 0 && (
        <div className="rounded-lg border border-line bg-subtle p-3 space-y-1.5">
          <p className="text-micro-12 font-semibold text-fg-secondary uppercase tracking-wide">
            Permisos de {role.name}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {role.permissions.map(p => (
              <span key={p} className="rounded-full bg-card border border-line px-2 py-0.5 text-micro-12 text-fg-secondary">
                {PERM_LABELS[p] ?? p}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const inputCls = 'w-full h-9 rounded-md border border-line bg-card px-3 text-small-13 text-fg placeholder:text-fg-tertiary focus:outline-none focus:border-action transition-colors'

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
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
