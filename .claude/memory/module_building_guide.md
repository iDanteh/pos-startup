---
name: Guía para construir un módulo manualmente
description: Paso a paso para implementar cualquier módulo nuevo siguiendo la arquitectura sin romper nada ni generar conflictos
type: project
---

# Cómo construir un módulo solo

El patrón tiene **7 pasos en orden fijo**. No saltes ninguno ni los reordenes.
Usa el módulo **Catalog** como referencia completa de módulo de negocio.
Usa el módulo **Auth** solo como referencia del Shared Kernel y UnitOfWork.

---

## Estructura completa de un módulo

```
src/modules/<nombre>/
├── domain/
│   └── repositories/
│       └── I<Nombre>Repository.ts    ← Paso 1: contrato + Snapshots
├── application/
│   ├── dtos/
│   │   └── <Nombre>Dtos.ts           ← Paso 2: DTOs de entrada y salida
│   ├── commands/
│   │   └── <Accion><Nombre>/
│   │       ├── <Accion><Nombre>Command.ts
│   │       └── <Accion><Nombre>Handler.ts   ← Paso 3
│   └── queries/
│       └── <Consulta>/
│           └── <Consulta>Handler.ts         ← Paso 4
├── infrastructure/
│   └── repositories/
│       └── <Nombre>Repository.ts            ← Paso 5
└── http/
    ├── schemas/
    │   └── <nombre>Schemas.ts               ← Paso 6a
    ├── <Nombre>Controller.ts                ← Paso 6b
    └── <nombre>.routes.ts                   ← Paso 6c
```

Después: registrar en `src/main.ts` → **Paso 7**

---

## Paso 1 — Contrato del repositorio

**Archivo:** `domain/repositories/I<Nombre>Repository.ts`

```typescript
// Solo interfaces y tipos planos (Snapshots).
// Sin implementación, sin imports de infraestructura.

export interface ProductSnapshot {
  id:        string
  tenantId:  string
  name:      string
  // ... todos los campos que persiste esta entidad
  createdAt: Date
  updatedAt: Date
}

export interface IProductRepository {
  findById(id: string, tenantId: string): Promise<ProductSnapshot | null>
  save(snapshot: ProductSnapshot): Promise<void>
  softDelete(id: string, tenantId: string): Promise<void>
  // ... métodos de consulta que necesita la capa de aplicación
}
```

**Reglas:**
- Solo interfaces y `type`/`interface` — cero lógica
- Los Snapshots son objetos planos (no clases, no métodos)
- `tenantId` siempre presente — es el guard del multi-tenant
- Soft delete en vez de hard delete cuando existan FKs (ventas, movimientos, etc.)

---

## Paso 2 — DTOs de entrada y salida

**Archivo:** `application/dtos/<Nombre>Dtos.ts`

```typescript
// Entrada: lo que llega del HTTP (ya validado por Zod en la capa HTTP)
export interface CreateProductDto {
  name:   string
  price:  number
  // campos opcionales con ?
}

// Salida: lo que devuelve la API al cliente
export interface ProductResponseDto {
  id:        string
  name:      string
  price:     number
  margin:    number  // campos calculados van aquí, no en la DB
  createdAt: string  // string ISO, no Date — JSON no serializa Date bien
}
```

**Reglas:**
- Los DTOs de salida usan `string` para fechas (ISO 8601), no `Date`
- Los campos calculados (márgenes, totales, flags derivados) van en el DTO, no en la tabla
- Mantén separados CreateDto y UpdateDto — el Update suele ser `Partial<CreateDto>`

---

## Paso 3 — Command Handlers (mutaciones)

**Archivos:** `application/commands/<Accion><Nombre>/`

```typescript
// <Accion><Nombre>Command.ts — interface plana con los datos necesarios
export interface CreateProductCommand {
  tenantId: string   // siempre incluir
  name:     string
  price:    number
}

// <Accion><Nombre>Handler.ts — recibe INTERFACES, retorna Result<T, AppError>
export class CreateProductHandler {
  constructor(private repo: IProductRepository) {}  // ← interfaz, no clase concreta

  async execute(cmd: CreateProductCommand): Promise<Result<{ productId: string }, AppError>> {
    // 1. Validaciones de negocio (unicidad, reglas de dominio)
    // 2. Construir el Snapshot con randomUUID()
    // 3. repo.save(snapshot)
    // 4. return ok({ productId })
  }
}
```

**Reglas:**
- El handler recibe solo `IRepository` — nunca `Pool` directamente
- Siempre retorna `Result<T, AppError>` — nunca lanza excepciones
- Si necesita transacción ACID multi-tabla → recibir `UnitOfWork` además del repo
- Un handler = una operación de negocio (Single Responsibility)

---

## Paso 4 — Query Handlers (lecturas)

**Archivos:** `application/queries/<Consulta>/`

```typescript
// El handler de query recibe Pool directamente — no usa repositorios
export class ListProductsHandler {
  constructor(private pool: Pool) {}

  async execute(query: ListProductsQuery): Promise<{ items: ProductResponseDto[]; total: number }> {
    // SQL directo con JOINs, paginación, ORDER BY
    // Mapea rows del resultado a DTOs directamente
    // Nunca reconstruye entidades de dominio
  }
}
```

**Por qué Pool directo y no el repositorio:**
CQRS: las lecturas no necesitan pasar por la capa de dominio. El repositorio existe para
garantizar invariantes al escribir. Para leer, el SQL optimizado es suficiente.

**Reglas:**
- Paginación siempre: `page`, `limit`, devuelve `{ items, total }`
- Convierte `NUMERIC` de PostgreSQL a `number` con `parseFloat()` o `::float` en SQL
- Los JOINs van aquí — no en el repositorio (que solo maneja una tabla)

---

## Paso 5 — Repositorio concreto

**Archivo:** `infrastructure/repositories/<Nombre>Repository.ts`

```typescript
export class ProductRepository implements IProductRepository {
  constructor(private pool: Pool) {}

  async findById(id: string, tenantId: string): Promise<ProductSnapshot | null> {
    const { rows } = await this.pool.query(
      `SELECT ... FROM products WHERE id = $1 AND tenant_id = $2`,
      [id, tenantId]
    )
    return rows[0] ? this.toSnapshot(rows[0]) : null
  }

  async save(p: ProductSnapshot): Promise<void> {
    // INSERT ... ON CONFLICT (id) DO UPDATE SET ...
    // ↑ Patrón upsert: sirve para crear Y actualizar con el mismo método
  }

  // Método privado que convierte row de DB a Snapshot tipado
  private toSnapshot(row: Record<string, unknown>): ProductSnapshot {
    return {
      id:    row['id']    as string,
      name:  row['name']  as string,
      price: parseFloat(row['price'] as string),  // ← NUMERIC viene como string de pg
      // ...
    }
  }
}
```

**Reglas:**
- `ON CONFLICT (id) DO UPDATE SET` — upsert en vez de insert/update separados
- `toSnapshot()` siempre privado — nadie fuera del repo necesita ese mapeo
- `parseFloat()` para NUMERIC/DECIMAL de PostgreSQL — el driver pg los devuelve como string
- Siempre incluir `tenant_id` en los WHERE — nunca devolver datos de otro tenant

---

## Paso 6 — Capa HTTP

### 6a — Schemas Zod

**Archivo:** `http/schemas/<nombre>Schemas.ts`

```typescript
import { z } from 'zod'

export const CreateProductSchema = z.object({
  name:  z.string().min(1).max(200),
  price: z.number().min(0),
  // z.coerce.number() para querystring (todo llega como string desde la URL)
})

// Inferir el tipo desde el schema — no duplicar la definición
export type CreateProductInput = z.infer<typeof CreateProductSchema>
```

### 6b — Controller

**Archivo:** `http/<Nombre>Controller.ts`

```typescript
export class ProductController {
  private repo:          ProductRepository
  private createHandler: CreateProductHandler
  private listHandler:   ListProductsHandler

  // ⚠️ IMPORTANTE: inicializar todo en el constructor, no como propiedades de clase
  // Las propiedades de clase que usan `this.pool` dan error TS2729
  constructor(pool: Pool) {
    this.repo          = new ProductRepository(pool)
    this.createHandler = new CreateProductHandler(this.repo)
    this.listHandler   = new ListProductsHandler(pool)
  }

  async create(req: FastifyRequest, reply: FastifyReply) {
    const body   = CreateProductSchema.parse(req.body)       // ← Zod valida y parsea
    const result = await this.createHandler.execute({ ...body, tenantId: req.ctx.tenantId })

    if (!result.ok) {
      return reply.status(result.error.code === 'CONFLICT' ? 409 : 400)
                  .send({ error: result.error })
    }
    return reply.status(201).send(result.value)
  }

  async list(req: FastifyRequest, reply: FastifyReply) {
    // Para querystring usar z.coerce en el schema
    const qs = ListProductsSchema.parse(req.query)
    // ↑ req.query, no req.body
    const result = await this.listHandler.execute({ ...qs, tenantId: req.ctx.tenantId })
    return reply.send(result)
  }

  async getOne(req: FastifyRequest, reply: FastifyReply) {
    const { id } = req.params as { id: string }   // ← cast explícito para params
    // ...
  }
}
```

### 6c — Routes

**Archivo:** `http/<nombre>.routes.ts`

```typescript
export async function productRoutes(app: FastifyInstance) {
  const ctrl = new ProductController(pool)   // ← importar pool del singleton

  // attachContext debe ser el PRIMER hook — extrae tenantId del JWT
  app.addHook('preHandler', attachContext)

  app.post(  '/products',     { preHandler: [requirePermission('products:manage')] }, ctrl.create.bind(ctrl))
  app.get(   '/products',     { preHandler: [requirePermission('products:manage')] }, ctrl.list.bind(ctrl))
  app.get(   '/products/:id', { preHandler: [requirePermission('products:manage')] }, ctrl.getOne.bind(ctrl))
  app.patch( '/products/:id', { preHandler: [requirePermission('products:manage')] }, ctrl.update.bind(ctrl))
  app.delete('/products/:id', { preHandler: [requirePermission('products:manage')] }, ctrl.remove.bind(ctrl))
}
```

**Reglas:**
- `.bind(ctrl)` siempre — sin esto `this` se pierde dentro del método
- `attachContext` como `addHook` — se aplica a todas las rutas del plugin automáticamente
- Permisos granulares: `products:manage`, `inventory:write`, `sales:create`, etc.

---

## Paso 7 — Registrar en main.ts

```typescript
// Importar
import { productRoutes } from './modules/catalog/http/catalog.routes'

// Dentro de bootstrap(), después de los otros módulos
await app.register(productRoutes, { prefix: '/api/v1' })
```

**Regla:** los módulos se registran en orden de dependencia lógica. Auth primero, luego Catalog, luego Inventory, luego Sales.

---

## Errores comunes y cómo evitarlos

| Error | Causa | Solución |
|-------|-------|----------|
| `TS2729: Property used before initialization` | Propiedades de clase que usan `this.pool` fuera del constructor | Mover toda la inicialización dentro de `constructor(pool: Pool)` |
| `NUMERIC` llega como `"18.00"` string | pg no convierte automáticamente | `parseFloat(row['price'] as string)` o `price::float` en SQL |
| `req.ctx` undefined | Falta `attachContext` en las routes | Agregar `app.addHook('preHandler', attachContext)` antes de las rutas |
| `req.params` sin tipo | Fastify tipea params como `unknown` | `const { id } = req.params as { id: string }` |
| Importar módulo B desde módulo A | Acoplamiento directo entre módulos | Comunicar vía EventBus: `SaleClosedEvent` → Inventory descuenta stock |
| `z.number()` falla en querystring | URL params son siempre string | Usar `z.coerce.number()` para campos de querystring |

---

## Checklist antes de hacer PR

- [ ] `npx tsc --noEmit` sin errores
- [ ] Todos los endpoints tienen `requirePermission`
- [ ] El controller inicializa dependencias en el constructor
- [ ] Los Query Handlers usan `Pool` directo, no repositorio
- [ ] Los Command Handlers reciben interfaces, no clases concretas
- [ ] `toSnapshot()` hace `parseFloat()` en campos NUMERIC
- [ ] Rutas registradas en `main.ts`
- [ ] `git add` solo archivos de `src/` y `package.json` — nunca `.env`
