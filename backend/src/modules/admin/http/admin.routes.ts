import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { pool } from '../../../shared/infrastructure/database/connection'
import { env  } from '../../../config/env'

export async function adminRoutes(app: FastifyInstance) {

  // ── Middleware: static Bearer token auth ─────────────────────────────────
  app.addHook('onRequest', async (req: FastifyRequest, reply: FastifyReply) => {
    const auth = req.headers['authorization'] ?? ''
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
    if (token !== env.ADMIN_SECRET) {
      return reply.status(401).send({ error: { code: 'UNAUTHORIZED', message: 'Admin secret inválido' } })
    }
  })

  // GET /admin/tenants — list all tenants with plan & status
  app.get('/admin/tenants', async (_req, reply) => {
    const { rows } = await pool.query<{
      id: string; name: string; slug: string; business_type: string
      is_active: boolean; created_at: string
      plan: string; plan_status: string
      user_count: string
    }>(`
      SELECT
        t.id, t.name, t.slug, t.business_type, t.is_active,
        t.created_at,
        COALESCE(s.plan, 'FREE')   AS plan,
        COALESCE(s.status,'TRIAL') AS plan_status,
        (SELECT COUNT(*) FROM users u WHERE u.tenant_id = t.id AND u.deleted_at IS NULL)::text AS user_count
      FROM tenants t
      LEFT JOIN subscriptions s ON s.tenant_id = t.id
      ORDER BY t.created_at DESC
    `)
    return reply.send(rows.map(r => ({
      id:           r.id,
      name:         r.name,
      slug:         r.slug,
      businessType: r.business_type,
      isActive:     r.is_active,
      createdAt:    r.created_at,
      plan:         r.plan,
      planStatus:   r.plan_status,
      userCount:    parseInt(r.user_count, 10),
    })))
  })

  // PATCH /admin/tenants/:id — toggle isActive
  app.patch('/admin/tenants/:id', async (req, reply) => {
    const { id } = req.params as { id: string }
    const { isActive } = req.body as { isActive: boolean }
    await pool.query(
      `UPDATE tenants SET is_active = $1, updated_at = NOW() WHERE id = $2`,
      [isActive, id],
    )
    return reply.status(204).send()
  })
}
