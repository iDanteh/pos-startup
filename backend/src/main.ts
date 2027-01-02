import 'reflect-metadata'           // Debe ser el primer import — requerido por tsyringe
import Fastify, { FastifyInstance } from 'fastify'
import fastifyJwt                   from '@fastify/jwt'
import fastifyCors                  from '@fastify/cors'
import { ZodError                 } from 'zod'
import { env                      } from './config/env'
import { runMigrations            } from './shared/infrastructure/database/migrate'
import { pool                     } from './shared/infrastructure/database/connection'
import { eventBus                 } from './shared/infrastructure/events/EventBus'
import { authRoutes               } from './modules/auth/http/auth.routes'
import { usersRoutes             } from './modules/auth/http/users.routes'
import { catalogRoutes           } from './modules/catalog/http/catalog.routes'
import { inventoryRoutes         } from './modules/inventory/http/inventory.routes'
import { salesRoutes             } from './modules/sales/http/sales.routes'
import { restaurantRoutes        } from './modules/restaurant/http/restaurant.routes'
import { accountingRoutes        } from './modules/accounting/http/accounting.routes'
import { settingsRoutes         } from './modules/auth/http/settings.routes'
import { adminRoutes            } from './modules/admin/http/admin.routes'
import { SaleClosedAccountingHandler } from './modules/accounting/application/handlers/SaleClosedAccountingHandler'
import { SaleClosedEvent          } from './modules/sales/domain/events/SaleClosedEvent'
import { SaleVoidedEvent          } from './modules/sales/domain/events/SaleVoidedEvent'

async function bootstrap() {
  // ── Migraciones ───────────────────────────────────────────
  await runMigrations()

  // ── Suscriptores de dominio ───────────────────────────────
  // Se registran antes de levantar el servidor para que ningún evento
  // emitido durante el warm-up quede sin handler.
  const accountingHandler = new SaleClosedAccountingHandler(pool)
  eventBus.subscribe<SaleClosedEvent>(
    SaleClosedEvent.EVENT_NAME,
    e => accountingHandler.onSaleClosed(e),
  )
  eventBus.subscribe<SaleVoidedEvent>(
    SaleVoidedEvent.EVENT_NAME,
    e => accountingHandler.onSaleVoided(e),
  )

  const app: FastifyInstance = Fastify({
    logger: {
      level:     env.NODE_ENV === 'production' ? 'warn' : 'info',
      transport: env.NODE_ENV !== 'production'
        ? { target: 'pino-pretty', options: { colorize: true } }
        : undefined,
    },
  })

  // ── Plugins ───────────────────────────────────────────────
  await app.register(fastifyCors, {
    origin: env.NODE_ENV === 'production' ? false : true,
  })

  await app.register(fastifyJwt, {
    secret: env.JWT_SECRET,
  })

  // ── Error handler global ──────────────────────────────────
  app.setErrorHandler((error, _req, reply) => {
    // Errores de validación Zod
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code:    'VALIDATION_ERROR',
          message: 'Datos de entrada inválidos',
          details: error.issues.map(e => ({
            field:   e.path.map(String).join('.'),
            message: e.message,
          })),
        },
      })
    }

    // Errores no controlados
    app.log.error(error)
    return reply.status(500).send({
      error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor' },
    })
  })

  // ── Health check ──────────────────────────────────────────
  app.get('/health', async () => ({
    status:  'ok',
    version: '0.1.0',
    env:     env.NODE_ENV,
  }))

  // ── Módulos ───────────────────────────────────────────────
  await app.register(authRoutes,       { prefix: '/api/v1' })
  await app.register(usersRoutes,      { prefix: '/api/v1' })
  await app.register(catalogRoutes,    { prefix: '/api/v1' })
  await app.register(inventoryRoutes,  { prefix: '/api/v1' })
  await app.register(salesRoutes,      { prefix: '/api/v1' })
  await app.register(restaurantRoutes, { prefix: '/api/v1' })
  await app.register(accountingRoutes, { prefix: '/api/v1' })
  await app.register(settingsRoutes,   { prefix: '/api/v1' })
  await app.register(adminRoutes,      { prefix: '/api/v1' })

  // ── Arrancar ──────────────────────────────────────────────
  await app.listen({ port: env.PORT, host: '0.0.0.0' })
  app.log.info(`🚀 Servidor corriendo en http://localhost:${env.PORT}`)
}

bootstrap().catch(err => {
  console.error('❌ Error al iniciar el servidor:', err)
  process.exit(1)
})
