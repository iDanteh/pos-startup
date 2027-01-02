import { FastifyRequest, FastifyReply } from 'fastify'
import { Pool                         } from 'pg'
import { z }                            from 'zod'
import { ProductRepository            } from '../infrastructure/repositories/ProductRepository'
import { CategoryRepository           } from '../infrastructure/repositories/CategoryRepository'
import { CreateProductHandler         } from '../application/commands/CreateProduct/CreateProductHandler'
import { UpdateProductHandler         } from '../application/commands/UpdateProduct/UpdateProductHandler'
import { DeleteProductHandler         } from '../application/commands/DeleteProduct/DeleteProductHandler'
import { CreateCategoryHandler        } from '../application/commands/CreateCategory/CreateCategoryHandler'
import { ImportProductsHandler        } from '../application/commands/ImportProducts/ImportProductsHandler'
import { ListProductsHandler          } from '../application/queries/ListProducts/ListProductsHandler'
import { GetProductHandler            } from '../application/queries/GetProduct/GetProductHandler'
import { ListCategoriesHandler        } from '../application/queries/ListCategories/ListCategoriesHandler'
import {
  CreateProductSchema,
  UpdateProductSchema,
  CreateCategorySchema,
  ListProductsSchema,
} from './schemas/catalogSchemas'

const ImportRowSchema = z.object({
  name:            z.string().min(1),
  barcode:         z.string().optional(),
  price:           z.number().positive(),
  cost:            z.number().min(0).optional(),
  taxIncluded:     z.boolean().optional(),
  categoryName:    z.string().optional(),
  minStock:        z.number().min(0).optional(),
  trackInventory:  z.boolean().optional(),
})

const ImportBodySchema = z.object({
  rows: z.array(ImportRowSchema).min(1).max(2000),
})

export class CatalogController {
  private productRepo:     ProductRepository
  private categoryRepo:    CategoryRepository
  private createProduct:   CreateProductHandler
  private updateProduct:   UpdateProductHandler
  private deleteProduct:   DeleteProductHandler
  private createCategory:  CreateCategoryHandler
  private importProducts:  ImportProductsHandler
  private listProducts:    ListProductsHandler
  private getProduct:      GetProductHandler
  private listCategories:  ListCategoriesHandler

  /**
   * Por qué construimos las dependencias aquí (Poor Man's DI):
   *   Los módulos de negocio reciben el Pool y construyen sus propios handlers.
   *   Es más simple que un DI container para un monolito, fácil de seguir y probar.
   */
  constructor(pool: Pool) {
    this.productRepo    = new ProductRepository(pool)
    this.categoryRepo   = new CategoryRepository(pool)
    this.createProduct  = new CreateProductHandler(this.productRepo)
    this.updateProduct  = new UpdateProductHandler(this.productRepo)
    this.deleteProduct   = new DeleteProductHandler(this.productRepo)
    this.createCategory  = new CreateCategoryHandler(this.categoryRepo)
    this.importProducts  = new ImportProductsHandler(pool)
    this.listProducts    = new ListProductsHandler(pool)
    this.getProduct      = new GetProductHandler(pool)
    this.listCategories  = new ListCategoriesHandler(pool)
  }

  // ── POST /products ────────────────────────────────────────
  async create(req: FastifyRequest, reply: FastifyReply) {
    const body     = CreateProductSchema.parse(req.body)
    const tenantId = req.ctx.tenantId

    const result = await this.createProduct.execute({ ...body, tenantId })
    if (!result.ok) {
      const status = result.error.code === 'CONFLICT' ? 409 : 400
      return reply.status(status).send({ error: result.error })
    }
    return reply.status(201).send({ productId: result.value.productId })
  }

  // ── GET /products ─────────────────────────────────────────
  async list(req: FastifyRequest, reply: FastifyReply) {
    const qs = ListProductsSchema.parse(req.query)
    const { items, total } = await this.listProducts.execute({
      tenantId: req.ctx.tenantId,
      ...qs,
    })
    return reply.send({ items, total, page: qs.page, limit: qs.limit })
  }

  // ── GET /products/:id ─────────────────────────────────────
  async getOne(req: FastifyRequest, reply: FastifyReply) {
    const { id } = req.params as { id: string }
    const product = await this.getProduct.execute(id, req.ctx.tenantId)
    if (!product) {
      return reply.status(404).send({ error: { code: 'PRODUCT_NOT_FOUND', message: 'Producto no encontrado' } })
    }
    return reply.send(product)
  }

  // ── PATCH /products/:id ───────────────────────────────────
  async update(req: FastifyRequest, reply: FastifyReply) {
    const { id } = req.params as { id: string }
    const body   = UpdateProductSchema.parse(req.body)
    const result = await this.updateProduct.execute({ ...body, id, tenantId: req.ctx.tenantId })
    if (!result.ok) {
      const status = result.error.code === 'PRODUCT_NOT_FOUND' ? 404 : 409
      return reply.status(status).send({ error: result.error })
    }
    return reply.status(204).send()
  }

  // ── DELETE /products/:id ──────────────────────────────────
  async remove(req: FastifyRequest, reply: FastifyReply) {
    const { id } = req.params as { id: string }
    const result = await this.deleteProduct.execute(id, req.ctx.tenantId)
    if (!result.ok) return reply.status(404).send({ error: result.error })
    return reply.status(204).send()
  }

  // ── POST /categories ──────────────────────────────────────
  async createCat(req: FastifyRequest, reply: FastifyReply) {
    const body   = CreateCategorySchema.parse(req.body)
    const result = await this.createCategory.execute({ ...body, tenantId: req.ctx.tenantId })
    if (!result.ok) return reply.status(409).send({ error: result.error })
    return reply.status(201).send({ categoryId: result.value.categoryId })
  }

  // ── GET /categories ───────────────────────────────────────
  async listCats(req: FastifyRequest, reply: FastifyReply) {
    const categories = await this.listCategories.execute(req.ctx.tenantId)
    return reply.send(categories)
  }

  // ── POST /products/import ─────────────────────────────────
  async import(req: FastifyRequest, reply: FastifyReply) {
    const { rows } = ImportBodySchema.parse(req.body)
    const result   = await this.importProducts.execute({
      tenantId: req.ctx.tenantId,
      userId:   req.ctx.userId,
      rows,
    })
    return reply.send(result)
  }
}
