import { FastifyInstance } from 'fastify'
import { pool            } from '../../../shared/infrastructure/database/connection'
import { attachContext, requirePermission } from '../../../shared/http/middleware/auth.middleware'
import { CatalogController } from './CatalogController'

export async function catalogRoutes(app: FastifyInstance) {
  const ctrl = new CatalogController(pool)

  // Todos los endpoints de catálogo requieren autenticación
  app.addHook('preHandler', attachContext)

  // ── Productos ─────────────────────────────────────────────
  // /import debe ir ANTES de /:id para evitar que Fastify interprete "import" como un UUID
  app.post(  '/products/import', { preHandler: [requirePermission('products:manage')] }, ctrl.import.bind(ctrl))
  app.post(  '/products',        { preHandler: [requirePermission('products:manage')] }, ctrl.create.bind(ctrl))
  app.get(   '/products',        { preHandler: [requirePermission('products:manage')] }, ctrl.list.bind(ctrl))
  app.get(   '/products/:id', { preHandler: [requirePermission('products:manage')] }, ctrl.getOne.bind(ctrl))
  app.patch( '/products/:id', { preHandler: [requirePermission('products:manage')] }, ctrl.update.bind(ctrl))
  app.delete('/products/:id', { preHandler: [requirePermission('products:manage')] }, ctrl.remove.bind(ctrl))

  // ── Categorías ────────────────────────────────────────────
  app.post('/categories', { preHandler: [requirePermission('products:manage')] }, ctrl.createCat.bind(ctrl))
  app.get( '/categories', { preHandler: [requirePermission('products:manage')] }, ctrl.listCats.bind(ctrl))
}
