---
name: Guía para construir un módulo manualmente
description: 7 pasos comentados profesionalmente — qué hace cada capa, por qué existe y cómo encaja en la arquitectura
type: project
---

# Cómo construir un módulo solo

**Referencia de código:** módulo `Catalog` en `src/modules/catalog/`
**Patrón:** 7 pasos en orden fijo. No saltes ninguno, no los reordenes.

---

## El modelo mental antes de empezar

Antes de escribir una línea, entiende qué problema resuelve esta arquitectura.

Un módulo mal diseñado parece funcionar al principio, pero con el tiempo:
- Cambiar la base de datos implica tocar código de negocio
- Un bug en Inventory rompe Sales porque están acoplados
- Agregar un segundo programador genera conflictos en cada PR
- Testear una sola regla de negocio requiere levantar toda la app

La arquitectura en 4 capas resuelve esto dándole **una sola responsabilidad a cada archivo**:

```
┌─────────────────────────────────────────────────────────┐
│  HTTP (routes + controller + schemas)                   │  ← "¿Qué llegó por la red?"
│  Traduce HTTP → objetos de negocio y viceversa          │
├─────────────────────────────────────────────────────────┤
│  Application (commands + queries)                       │  ← "¿Qué debe pasar?"
│  Orquesta el flujo, aplica reglas de negocio            │
├─────────────────────────────────────────────────────────┤
│  Domain (interfaces + snapshots)                        │  ← "¿Qué puede existir?"
│  Define contratos sin saber cómo se implementan         │
├─────────────────────────────────────────────────────────┤
│  Infrastructure (repositorios concretos)                │  ← "¿Cómo se persiste?"
│  Habla con PostgreSQL, archivos, APIs externas          │
└─────────────────────────────────────────────────────────┘
```

La regla de oro: **las capas de arriba conocen las de abajo a través de interfaces, nunca directamente.** El domain no sabe que existe PostgreSQL. La application no sabe si los datos vienen de Postgres, Redis o un archivo de texto.

---

## Estructura completa de un módulo

```
src/modules/<nombre>/
├── domain/
│   └── repositories/
│       └── I<Nombre>Repository.ts    ← Paso 1
├── application/
│   ├── dtos/
│   │   └── <Nombre>Dtos.ts           ← Paso 2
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

Registrar en `src/main.ts` → **Paso 7**

---

## Paso 1 — Contrato del repositorio (Domain Layer)

### ¿Qué es?

Un contrato es una **promesa escrita en código**: "quien implemente esto, deberá tener estos métodos con estas firmas". En TypeScript se expresa como `interface`.

El archivo define dos cosas:
1. **Snapshot** — cómo se ve un registro de esta entidad como dato plano (sin lógica)
2. **IRepository** — qué operaciones están disponibles sobre esos datos

### ¿Por qué empieza aquí y no en la base de datos?

Porque estás diseñando **desde la perspectiva del negocio, no de la tecnología**.

Cuando defines el contrato primero, te haces la pregunta correcta: *¿qué necesita saber mi código de negocio sobre los productos?* No: *¿cómo guardo esto en Postgres?*

Esto tiene una consecuencia poderosa: si mañana cambias de PostgreSQL a MongoDB, o agregas un caché en Redis, el código de negocio no se toca. Solo cambias la implementación del repositorio (Paso 5).

### ¿Qué es un Snapshot?

Un Snapshot es simplemente un objeto plano que representa el estado actual de una entidad en la base de datos. Es como una foto: tiene datos, pero no tiene comportamiento.

La diferencia con una clase de dominio completa (como `User` en el módulo Auth) es que el Snapshot es más pragmático: no tiene métodos, no valida nada, solo describe los campos. Es suficiente para módulos de negocio que no tienen reglas de dominio complejas.

```typescript
// ✅ Snapshot: solo datos, sin lógica
export interface ProductSnapshot {
  id:             string    // UUID — generado por la app, no por la DB
  tenantId:       string    // ← SIEMPRE presente, es el guard del multi-tenant
  categoryId:     string | null
  name:           string
  price:          number
  cost:           number
  isActive:       boolean
  createdAt:      Date
  updatedAt:      Date
}

// El contrato: define QUÉ se puede hacer, no CÓMO
export interface IProductRepository {
  findById(id: string, tenantId: string): Promise<ProductSnapshot | null>
  save(snapshot: ProductSnapshot): Promise<void>      // ← crea Y actualiza (upsert)
  softDelete(id: string, tenantId: string): Promise<void>
}
```

### Por qué `tenantId` siempre en los parámetros

En un sistema multi-tenant, el `tenantId` es el guardia de seguridad. Si un método de repositorio no recibe `tenantId`, puede devolver datos del tenant incorrecto. Es un error de diseño que genera una brecha de seguridad grave. **Siempre en los parámetros, nunca asumir.**

### Por qué soft delete en vez de borrar

Cuando borras un producto físicamente de la DB (`DELETE FROM products`), rompes la integridad referencial: las ventas pasadas que referencian ese producto quedan huérfanas. El soft delete (`is_active = FALSE`) preserva el historial y es reversible.

---

## Paso 2 — DTOs de entrada y salida (Application Layer)

### ¿Qué es un DTO?

DTO significa *Data Transfer Object*. Es un objeto cuya única función es transportar datos entre capas. No tiene lógica de negocio, no conecta a la base de datos, solo describe la forma de los datos en movimiento.

### ¿Por qué no usar el Snapshot directamente?

El Snapshot refleja cómo se guarda la entidad internamente. El DTO refleja cómo se presenta al mundo externo. Son propósitos diferentes y cambian por razones diferentes:

- **El Snapshot cambia** cuando cambias la estructura de la base de datos
- **El DTO de entrada cambia** cuando el frontend necesita enviar datos de una nueva forma
- **El DTO de salida cambia** cuando el cliente necesita ver información adicional calculada

Si los mezclas, cambiar la DB impacta la API, y cambiar la API impacta la DB. Dos razones de cambio acopladas = fragilidad.

```typescript
// DTO de ENTRADA: lo que el cliente envía al crear un producto
// Solo los campos que el usuario puede proporcionar
export interface CreateProductDto {
  name:            string
  price:           number
  cost:            number
  categoryId?:     string   // ? = opcional
  taxRate?:        number   // si no llega, el handler pone 0.16 por defecto
}

// DTO de SALIDA: lo que la API devuelve al cliente
// Puede incluir campos calculados que no existen en la DB
export interface ProductResponseDto {
  id:        string
  name:      string
  price:     number
  cost:      number
  margin:    number    // ← calculado: (price - cost) / price * 100. No está en la DB.
  createdAt: string    // ← string ISO 8601, no Date. JSON.stringify() no serializa Date.
}
```

### Por qué las fechas son `string` en los DTOs de salida

JavaScript tiene un comportamiento silencioso: cuando haces `JSON.stringify({ date: new Date() })`, la fecha se convierte en string ISO automáticamente. Pero TypeScript tipado con `Date` en el DTO miente — el cliente real recibirá un string, no un objeto `Date`. Ser explícito con `string` documenta la realidad.

---

## Paso 3 — Command Handlers (Application Layer)

### ¿Qué es un Command?

Un Command representa una **intención de cambiar el estado del sistema**. `CreateProduct`, `UpdateProduct`, `CloseOrder` son Commands.

El patrón CQRS (Command Query Responsibility Segregation) separa las operaciones que **modifican** datos de las que **leen** datos. Esto importa porque:

- Las escrituras necesitan validaciones, transacciones, reglas de negocio
- Las lecturas solo necesitan devolver datos rápido, con JOINs optimizados
- Mezclarlos en el mismo código hace que las dos responsabilidades se contaminen

### Anatomía de un Command Handler

Cada operación tiene **dos archivos**:

```typescript
// 1. El Command — solo define los datos que necesita la operación
//    Es un "mensaje" que contiene exactamente lo que el handler necesita saber.
//    Sin lógica, sin imports, sin dependencias.
export interface CreateProductCommand {
  tenantId:  string   // siempre presente
  name:      string
  price:     number
  cost:      number
}

// 2. El Handler — ejecuta la operación usando el comando
export class CreateProductHandler {

  // Recibe la INTERFAZ IProductRepository, no ProductRepository (la clase concreta).
  // Esto es el principio D de SOLID: Dependency Inversion.
  // El handler no sabe si los datos van a PostgreSQL, a un mock de tests o a un archivo.
  constructor(private repo: IProductRepository) {}

  async execute(cmd: CreateProductCommand): Promise<Result<{ productId: string }, AppError>> {

    // Paso 1: validaciones de negocio ANTES de tocar la DB
    // Si una regla falla, retornamos err() — nunca lanzamos excepciones
    if (cmd.price < cmd.cost) {
      return err({ code: 'VALIDATION_ERROR', message: 'El precio no puede ser menor al costo' })
    }

    // Paso 2: construir el snapshot con un ID nuevo
    const snapshot: ProductSnapshot = {
      id:        randomUUID(),   // la app genera el ID, no la DB
      tenantId:  cmd.tenantId,
      name:      cmd.name,
      price:     cmd.price,
      cost:      cmd.cost,
      isActive:  true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    // Paso 3: persistir via repositorio (el handler no sabe nada de SQL)
    await this.repo.save(snapshot)

    // Paso 4: retornar éxito con los datos relevantes
    return ok({ productId: snapshot.id })
  }
}
```

### Por qué `Result<T, E>` en vez de `try/catch`

El patrón Result hace los errores **explícitos y tipados**. Con `try/catch`, un error inesperado puede propagarse silenciosamente por las capas. Con `Result`, TypeScript te obliga a preguntar `if (!result.ok)` antes de usar el valor.

Comparación:
```typescript
// ❌ Con excepciones: el llamador puede olvidarse del try/catch
const productId = await handler.execute(cmd)   // puede explotar silenciosamente

// ✅ Con Result: TypeScript no te deja ignorar el caso de error
const result = await handler.execute(cmd)
if (!result.ok) return reply.status(400).send(result.error)
// aquí TypeScript sabe que result.value existe
```

### Cuándo usar `UnitOfWork` (transacciones ACID)

Cuando una operación toca **más de una tabla** y necesita atomicidad (todo o nada), el handler recibe `UnitOfWork` además del repositorio:

```typescript
// Ejemplo: crear una venta toca sales + sale_items + payments + stock_entries
// Si falla cualquier INSERT, todo debe revertirse
constructor(private saleRepo: ISaleRepository, private uow: UnitOfWork) {}

async execute(cmd: CreateSaleCommand) {
  await this.uow.begin()
  try {
    await this.saleRepo.save(sale, this.uow.client)
    await this.saleRepo.saveItems(items, this.uow.client)
    await this.uow.commit()
    return ok(...)
  } catch {
    await this.uow.rollback()
    return err(...)
  }
}
```

---

## Paso 4 — Query Handlers (Application Layer)

### ¿Por qué las queries son diferentes a los commands?

Los Query Handlers **no modifican nada**. Solo leen y devuelven datos. Esa diferencia aparentemente simple tiene implicaciones arquitecturales importantes:

- No necesitan validaciones de negocio ni transacciones
- Pueden hacer JOINs complejos entre tablas para devolver exactamente lo que el cliente necesita
- No tienen que reconstruir entidades de dominio — es overhead innecesario

Por eso reciben el `Pool` de base de datos directamente, en vez de pasar por un repositorio.

```typescript
export class ListProductsHandler {

  // Pool directo: las lecturas no necesitan pasar por el dominio
  constructor(private pool: Pool) {}

  async execute(query: ListProductsQuery): Promise<{ items: ProductResponseDto[]; total: number }> {

    // La query puede hacer JOINs con otras tablas para enriquecer el resultado.
    // Esto sería imposible si usáramos IProductRepository, que solo conoce la tabla products.
    const { rows } = await this.pool.query(`
      SELECT
        p.id,
        p.name,
        p.price::float,          -- ::float convierte NUMERIC a number directamente en SQL
        p.cost::float,
        c.name AS category_name  -- JOIN con categorías para evitar un segundo request
      FROM products p
      LEFT JOIN product_categories c ON c.id = p.category_id
      WHERE p.tenant_id = $1 AND p.is_active = TRUE
      ORDER BY p.name ASC
      LIMIT $2 OFFSET $3
    `, [query.tenantId, query.limit, offset])

    // Mapeo directo de row a DTO — sin pasar por entidades de dominio
    return {
      items: rows.map(r => ({
        id:           r.id,
        name:         r.name,
        price:        r.price,
        cost:         r.cost,
        margin:       r.price > 0 ? Math.round((r.price - r.cost) / r.price * 10000) / 100 : 0,
        categoryName: r.category_name ?? null,
      })),
      total,
    }
  }
}
```

### Paginación siempre

Nunca devuelvas listas sin paginar. Un negocio con 10,000 productos haría un query de 10,000 rows en cada carga. La paginación es una responsabilidad del query handler:

```typescript
const page   = Math.max(1, query.page ?? 1)
const limit  = Math.min(100, query.limit ?? 50)   // máximo 100 por página
const offset = (page - 1) * limit

// Siempre devolver el total para que el cliente pueda mostrar "Página 3 de 47"
const countResult = await this.pool.query(`SELECT COUNT(*) FROM products WHERE ...`, params)
const total = parseInt(countResult.rows[0].count, 10)
```

---

## Paso 5 — Repositorio concreto (Infrastructure Layer)

### ¿Qué es y qué hace exactamente?

El repositorio concreto es la **única pieza del sistema que conoce SQL y PostgreSQL**. Todo lo que necesite hablar con la base de datos, pasa por aquí.

Implementa exactamente la interfaz definida en el Paso 1 — ni más, ni menos. Esta disciplina garantiza que el código de negocio pueda seguir funcionando aunque cambies todo este archivo.

```typescript
export class ProductRepository implements IProductRepository {
  constructor(private pool: Pool) {}

  async findById(id: string, tenantId: string): Promise<ProductSnapshot | null> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id, name, price, cost, is_active, created_at, updated_at
       FROM products
       WHERE id = $1 AND tenant_id = $2`,   // ← tenantId en TODOS los WHERE
      [id, tenantId]
    )
    // Si no existe, retorna null — el handler decide qué hacer con eso
    return rows[0] ? this.toSnapshot(rows[0]) : null
  }

  async save(p: ProductSnapshot): Promise<void> {
    // El patrón UPSERT (INSERT + ON CONFLICT) permite usar save() para crear Y actualizar.
    // Ventaja: el handler solo llama save() en ambos casos.
    // Sin esto, necesitarías create() y update() por separado, duplicando lógica.
    await this.pool.query(
      `INSERT INTO products (id, tenant_id, name, price, cost, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
       ON CONFLICT (id) DO UPDATE SET
         name       = EXCLUDED.name,
         price      = EXCLUDED.price,
         cost       = EXCLUDED.cost,
         is_active  = EXCLUDED.is_active,
         updated_at = NOW()`,
      [p.id, p.tenantId, p.name, p.price, p.cost, p.isActive, p.createdAt]
    )
  }

  // Método privado: solo el repositorio necesita este mapeo.
  // Nadie más debería transformar rows de DB en objetos.
  private toSnapshot(row: Record<string, unknown>): ProductSnapshot {
    return {
      id:        row['id']       as string,
      tenantId:  row['tenant_id'] as string,
      name:      row['name']     as string,
      // ⚠️ NUMERIC de PostgreSQL llega como string "18.00" — hay que convertir
      price:     parseFloat(row['price'] as string),
      cost:      parseFloat(row['cost']  as string),
      isActive:  row['is_active'] as boolean,
      createdAt: row['created_at'] as Date,
      updatedAt: row['updated_at'] as Date,
    }
  }
}
```

### Por qué PostgreSQL devuelve NUMERIC como string

Es una decisión del driver `pg`: los tipos `NUMERIC` y `DECIMAL` de PostgreSQL pueden tener precisión arbitraria (más grande que un `number` de JavaScript). Para no perder precisión silenciosamente, `pg` los devuelve como string. Para nuestros precios, `parseFloat()` es suficiente. Para cálculos financieros críticos, considera la librería `decimal.js`.

---

## Paso 6 — Capa HTTP

La capa HTTP es el **punto de entrada del sistema**. Recibe las peticiones del mundo exterior, las valida, las traduce al lenguaje del negocio, y formatea las respuestas.

Se divide en tres archivos por la misma razón que todo lo demás: separación de responsabilidades.

---

### 6a — Schemas Zod (validación)

**¿Por qué validar aquí y no en el handler?**

La validación de forma (¿el dato tiene el formato correcto?) sucede en el borde del sistema, donde los datos entran. Los handlers asumen que los datos que reciben son correctos en forma — ellos solo validan reglas de negocio (¿el slug ya existe?, ¿el precio es mayor al costo?).

Zod hace dos cosas en una sola llamada: **valida y parsea**. Si el schema dice `z.number().min(0)` y llega `"abc"`, Zod lanza un error descriptivo antes de que el dato contamine el sistema.

```typescript
import { z } from 'zod'

export const CreateProductSchema = z.object({
  name:     z.string().min(1).max(200),   // min(1) previene strings vacíos
  price:    z.number().min(0),            // no acepta precios negativos
  taxRate:  z.number().min(0).max(1).default(0.16),  // default si no llega
  unit:     z.enum(['PIECE', 'KG', 'GRAM']),          // solo valores permitidos
  imageUrl: z.string().url().optional(),   // si llega, debe ser URL válida
})

// Inferir el tipo TypeScript desde el schema.
// Nunca definas el tipo por separado — sería duplicar y podrían desincronizarse.
export type CreateProductInput = z.infer<typeof CreateProductSchema>

// Para querystring (parámetros de URL), usa z.coerce
// porque todo lo que llega por URL es string: "?page=2" llega como string "2"
export const ListProductsSchema = z.object({
  page:   z.coerce.number().int().min(1).default(1),  // coerce: "2" → 2
  limit:  z.coerce.number().int().min(1).max(100).default(50),
  search: z.string().optional(),
})
```

---

### 6b — Controller (orquestación)

El Controller es el **punto de encuentro** entre el mundo HTTP y el mundo del negocio. Su única responsabilidad es:

1. Recibir la request HTTP
2. Validar con Zod
3. Llamar al handler correcto
4. Traducir el `Result` al código HTTP apropiado

```typescript
export class CatalogController {
  // Declarar primero, inicializar en el constructor.
  // ⚠️ No hagas: private repo = new ProductRepository(this.pool)
  //    TypeScript lanza TS2729 porque this.pool no existe todavía cuando
  //    se evalúa la propiedad de clase. El constructor se ejecuta después.
  private productRepo:   ProductRepository
  private createHandler: CreateProductHandler
  private listHandler:   ListProductsHandler

  constructor(pool: Pool) {
    // Aquí sí existe pool — el constructor recibe todo lo que necesita
    this.productRepo   = new ProductRepository(pool)
    this.createHandler = new CreateProductHandler(this.productRepo)
    this.listHandler   = new ListProductsHandler(pool)
  }

  async create(req: FastifyRequest, reply: FastifyReply) {
    // parse() de Zod lanza ZodError si falla — el error handler global en main.ts
    // lo captura y devuelve un 400 con los detalles del error automáticamente.
    const body = CreateProductSchema.parse(req.body)

    // req.ctx lo agrega el middleware attachContext al verificar el JWT.
    // Contiene tenantId, userId, roleId, permissions[].
    const result = await this.createHandler.execute({
      ...body,
      tenantId: req.ctx.tenantId,
    })

    // Traducir el Result al código HTTP correcto:
    // ok → 201 Created | CONFLICT → 409 | error genérico → 400
    if (!result.ok) {
      const status = result.error.code === 'CONFLICT' ? 409 : 400
      return reply.status(status).send({ error: result.error })
    }
    return reply.status(201).send(result.value)
  }

  async list(req: FastifyRequest, reply: FastifyReply) {
    // req.query para querystring (?search=coca&page=2)
    // req.body para cuerpo del POST/PATCH
    const qs = ListProductsSchema.parse(req.query)
    const result = await this.listHandler.execute({ ...qs, tenantId: req.ctx.tenantId })
    return reply.send(result)
  }

  async getOne(req: FastifyRequest, reply: FastifyReply) {
    // Fastify tipea req.params como unknown — necesitas el cast explícito
    const { id } = req.params as { id: string }
    const product = await this.getProductHandler.execute(id, req.ctx.tenantId)
    if (!product) {
      return reply.status(404).send({ error: { code: 'PRODUCT_NOT_FOUND', message: 'Producto no encontrado' } })
    }
    return reply.send(product)
  }
}
```

---

### 6c — Routes (configuración de endpoints)

El archivo de rutas es el **mapa del módulo**: declara qué URLs existen, qué permisos necesitan y qué método del controller las maneja.

```typescript
export async function catalogRoutes(app: FastifyInstance) {
  const ctrl = new CatalogController(pool)

  // addHook('preHandler', ...) ejecuta este middleware ANTES de cada ruta del plugin.
  // attachContext verifica el JWT y pone tenantId/userId/permissions en req.ctx.
  // Si el token es inválido o falta, devuelve 401 automáticamente.
  app.addHook('preHandler', attachContext)

  // requirePermission('products:manage') verifica que req.ctx.permissions
  // incluya ese permiso. Si no, devuelve 403 Forbidden.
  // Cada endpoint puede tener un permiso diferente — granularidad fina.
  app.post(  '/products',     { preHandler: [requirePermission('products:manage')] }, ctrl.create.bind(ctrl))
  app.get(   '/products',     { preHandler: [requirePermission('products:manage')] }, ctrl.list.bind(ctrl))
  app.get(   '/products/:id', { preHandler: [requirePermission('products:manage')] }, ctrl.getOne.bind(ctrl))
  app.patch( '/products/:id', { preHandler: [requirePermission('products:manage')] }, ctrl.update.bind(ctrl))
  app.delete('/products/:id', { preHandler: [requirePermission('products:manage')] }, ctrl.remove.bind(ctrl))
}
```

**Por qué `.bind(ctrl)` es obligatorio:**

En JavaScript, cuando pasas un método de clase como callback, pierde su contexto `this`. Sin `.bind(ctrl)`, dentro de `ctrl.create` la referencia `this.createHandler` sería `undefined`.

```typescript
// ❌ Sin bind: this es undefined adentro del método
app.post('/products', ctrl.create)

// ✅ Con bind: this siempre apunta a la instancia de ctrl
app.post('/products', ctrl.create.bind(ctrl))
```

---

## Paso 7 — Registrar en main.ts

El último paso conecta el módulo al servidor Fastify. Fastify usa el concepto de **plugins**: cada módulo es un plugin que se "registra" en la app con un prefijo de URL.

```typescript
// En main.ts, dentro de la función bootstrap()
import { catalogRoutes } from './modules/catalog/http/catalog.routes'

// prefix: '/api/v1' significa que todas las rutas del módulo
// quedan bajo /api/v1/products, /api/v1/categories, etc.
await app.register(catalogRoutes, { prefix: '/api/v1' })
```

**Orden de registro:** Auth primero (todos los demás dependen del JWT), luego Catalog, Inventory, Sales. No es estrictamente obligatorio por la arquitectura, pero es buena práctica documentar las dependencias con el orden.

---

## Cómo se comunican los módulos entre sí

**Regla absoluta: los módulos no se importan entre sí.**

Si Inventory necesita saber que se hizo una venta, no importa nada de Sales. En cambio, Sales publica un evento en el EventBus, e Inventory lo escucha:

```typescript
// En Sales — después del commit de la transacción:
await eventBus.publish([new SaleClosedEvent({ tenantId, saleId, items })])

// En Inventory — registrado al arrancar la app:
eventBus.subscribe('SaleClosedEvent', async (event) => {
  for (const item of event.items) {
    await stockRepo.adjust(item.productId, -item.quantity, 'SALE', event.saleId)
  }
})
```

**Por qué esto importa para trabajar en paralelo:**
- Puedes construir Inventory sin que Sales exista todavía
- Puedes construir Sales sin que Inventory esté terminado
- Si Inventory tiene un bug, Sales sigue funcionando (el EventBus usa `Promise.allSettled`)
- Nunca hay conflictos de merge entre módulos

---

## Errores comunes y por qué ocurren

| Error | Por qué ocurre | Cómo resolverlo |
|-------|---------------|-----------------|
| `TS2729: Property used before initialization` | Inicializas `private repo = new Repo(this.pool)` como propiedad de clase. `this.pool` no existe aún en ese momento. | Mover **todo** al cuerpo del `constructor(pool)` |
| `NUMERIC` llega como `"18.00"` string | El driver `pg` no convierte automáticamente para preservar precisión | `parseFloat(row['price'] as string)` o `price::float` en el SQL |
| `req.ctx` es undefined | Falta `attachContext` en el archivo de routes | `app.addHook('preHandler', attachContext)` antes de las rutas |
| `req.params` sin tipo | Fastify tipea params como `unknown` para ser seguro | `const { id } = req.params as { id: string }` |
| Módulo A importa clase de módulo B | Acoplamiento directo — rompe la independencia | Comunicar vía EventBus: publicar evento → suscribir listener |
| `z.number()` falla en querystring | Todo lo que viene por URL (`?page=2`) es string | `z.coerce.number()` convierte "2" → 2 automáticamente |
| Handler no tipado devuelve error silencioso | `catch(e)` sin tipo — `e` es `unknown` en TypeScript strict | `catch(error) { return err({ code: 'INTERNAL_ERROR', ... }) }` |

---

## Checklist antes de hacer PR

```
Compilación
  [ ] npx tsc --noEmit sin errores
  [ ] npm run dev arranca sin errores

Domain (Paso 1)
  [ ] El Snapshot tiene todos los campos de la tabla (incluido tenantId)
  [ ] La interfaz del repositorio solo tiene los métodos que realmente se usan

Application (Pasos 2-4)
  [ ] Los DTOs de salida usan string para fechas
  [ ] Los Command Handlers reciben interfaces (I-prefijo), no clases concretas
  [ ] Los Query Handlers reciben Pool directamente
  [ ] Todos los handlers retornan Result<T, AppError>, nunca lanzan excepciones
  [ ] Las queries tienen paginación (page, limit, total)

Infrastructure (Paso 5)
  [ ] toSnapshot() hace parseFloat() en todos los campos NUMERIC/DECIMAL
  [ ] Todos los WHERE incluyen tenant_id = $n
  [ ] save() usa INSERT ... ON CONFLICT (upsert)

HTTP (Paso 6)
  [ ] Todos los endpoints tienen requirePermission
  [ ] attachContext es el primer addHook
  [ ] El controller inicializa dependencias en constructor(), no como propiedades
  [ ] Todos los métodos del controller tienen .bind(ctrl) en las rutas
  [ ] req.query para filtros/paginación — req.body para datos del POST/PATCH

Registro (Paso 7)
  [ ] Rutas registradas en main.ts con prefix '/api/v1'

Git
  [ ] git add solo src/ y package.json — NUNCA .env
  [ ] npx tsc --noEmit pasa en limpio antes del commit
```
