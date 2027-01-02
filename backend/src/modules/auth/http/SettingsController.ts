import { FastifyRequest, FastifyReply } from 'fastify'
import { z }                            from 'zod'
import { Pool }                         from 'pg'
import { UnitOfWork }                   from '../../../shared/infrastructure/database/UnitOfWork'

const PatchSettingsSchema = z.object({
  // Tenant
  name:           z.string().min(2).max(150).optional(),
  rfc:            z.string().max(13).nullable().optional(),
  phone:          z.string().max(20).nullable().optional(),
  // Config
  taxRate:        z.number().min(0).max(1).optional(),   // fracción: 0.16 = 16%
  invoiceEnabled: z.boolean().optional(),
  modules:        z.array(z.enum(['TABLES', 'KITCHEN', 'DELIVERY'])).optional(),
  timezone:       z.string().max(50).optional(),
})

/**
 * SettingsController
 *
 * Expone la configuración del tenant como un recurso único (singleton):
 *   GET  /settings → devuelve tenant + tenant_config en un DTO plano
 *   PATCH /settings → actualiza ambas tablas en una sola transacción ACID
 *
 * Por qué una sola transacción: si el UPDATE de tenants tiene éxito pero el de
 * tenant_configs falla, el estado quedaría inconsistente. ACID lo evita.
 *
 * Permiso requerido: config:manage (solo OWNER por defecto).
 */
export class SettingsController {
  constructor(private pool: Pool) {}

  async getSettings(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.ctx.tenantId

    const { rows } = await this.pool.query(
      `SELECT
         t.id, t.name, t.slug, t.business_type AS "businessType",
         t.rfc, t.phone,
         tc.currency, tc.timezone,
         tc.tax_rate::float       AS "taxRate",
         tc.invoice_enabled       AS "invoiceEnabled",
         tc.modules,
         s.plan, s.status         AS "planStatus"
       FROM tenants t
       JOIN tenant_configs  tc ON tc.tenant_id = t.id
       LEFT JOIN subscriptions s ON s.tenant_id = t.id
       WHERE t.id = $1`,
      [tenantId],
    )

    if (!rows[0]) {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Tenant no encontrado' } })
    }

    return reply.send(rows[0])
  }

  async patchSettings(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = req.ctx.tenantId
    const body     = PatchSettingsSchema.parse(req.body)

    const uow = new UnitOfWork(this.pool)
    try {
      await uow.begin()
      const client = uow.client

      // ── Actualizar tenants ────────────────────────────────
      const tenantFields: string[] = []
      const tenantParams: unknown[] = [tenantId]

      if (body.name  !== undefined) { tenantParams.push(body.name);  tenantFields.push(`name = $${tenantParams.length}`) }
      if (body.rfc   !== undefined) { tenantParams.push(body.rfc);   tenantFields.push(`rfc  = $${tenantParams.length}`) }
      if (body.phone !== undefined) { tenantParams.push(body.phone); tenantFields.push(`phone = $${tenantParams.length}`) }

      if (tenantFields.length > 0) {
        await client.query(
          `UPDATE tenants SET ${tenantFields.join(', ')}, updated_at = NOW() WHERE id = $1`,
          tenantParams,
        )
      }

      // ── Actualizar tenant_configs ─────────────────────────
      const cfgFields: string[] = []
      const cfgParams: unknown[] = [tenantId]

      if (body.taxRate        !== undefined) { cfgParams.push(body.taxRate);          cfgFields.push(`tax_rate        = $${cfgParams.length}`) }
      if (body.invoiceEnabled !== undefined) { cfgParams.push(body.invoiceEnabled);   cfgFields.push(`invoice_enabled = $${cfgParams.length}`) }
      if (body.modules        !== undefined) { cfgParams.push(JSON.stringify(body.modules)); cfgFields.push(`modules = $${cfgParams.length}::jsonb`) }
      if (body.timezone       !== undefined) { cfgParams.push(body.timezone);         cfgFields.push(`timezone        = $${cfgParams.length}`) }

      if (cfgFields.length > 0) {
        await client.query(
          `UPDATE tenant_configs SET ${cfgFields.join(', ')} WHERE tenant_id = $1`,
          cfgParams,
        )
      }

      await uow.commit()
      return reply.status(204).send()

    } catch (error) {
      await uow.rollback()
      console.error('[SettingsController.patchSettings]', error)
      return reply.status(500).send({ error: { code: 'INTERNAL_ERROR', message: 'Error al guardar la configuración' } })
    }
  }
}
