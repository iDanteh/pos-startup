---
name: Estado del Proyecto POS Startup
description: Arquitectura decidida, stack definido, backend inicializado con Auth funcional y contratos de módulos listos
type: project
---

## Decisiones tomadas (no reabrir)

- **Stack backend:** Node.js + TypeScript, Fastify, PostgreSQL, Zod, tsyringe
- **Arquitectura:** Modular Monolith + Clean Architecture + CQRS ligero (Commands/Queries separados)
- **Multi-tenant:** Row-level con `tenant_id` en cada tabla (no schema-per-tenant)
- **Offline:** PWA con Service Worker + sync bidireccional (pendiente de implementar en frontend)
- **Deployment:** VPS (Hetzner ~$20/mes), Docker Compose, Nginx
- **Modelo de negocio:** Freemium — FREE (1 usuario, 1 terminal) → PRO (por sucursal) → ENTERPRISE
- **Legal México:** Alta SAT como Persona Física RESICO antes del primer cobro, Stripe para pagos recurrentes
- **MVP objetivo:** Restaurantes y abarrotes (mismo core, diferente configuración por módulos)

**Why:** Recursos propios, crecimiento orgánico, sin publicidad paga. El sistema debe ser vendible como SaaS.
**How to apply:** Siempre priorizar time-to-market sobre over-engineering. Decisiones arquitecturales ya están tomadas — no proponer cambios de stack sin motivo fuerte.

---

## Ubicación del proyecto

```
D:\POS-Startup\backend\     ← Backend API (Node.js + TypeScript)
```

---

## Lo que está construido (100% funcional, compila sin errores)

### Shared Kernel — `src/shared/`
- `domain/Entity.ts` — Clase base para entidades con UUID
- `domain/AggregateRoot.ts` — Extiende Entity, maneja Domain Events
- `domain/ValueObject.ts` — Inmutable, comparación por valor
- `domain/DomainEvent.ts` + `BaseDomainEvent`
- `domain/Result.ts` — Patrón Result<T,E> con todos los ErrorCodes tipados
- `infrastructure/database/connection.ts` — Pool pg singleton
- `infrastructure/database/UnitOfWork.ts` — Transacciones ACID multi-repositorio
- `infrastructure/events/EventBus.ts` — EventBus en memoria (swappeable)
- `http/middleware/auth.middleware.ts` — attachContext + requirePermission

### Módulo Auth (completo, las 4 capas)
- `POST /api/v1/auth/register` — Crea tenant + config + suscripción FREE + rol OWNER + usuario en 1 transacción ACID
- `POST /api/v1/auth/login` — Verifica credenciales, retorna JWT con permissions[]
- `GET  /health` — Health check

### Contratos definidos (interfaces listas, SIN implementar aún)
- `catalog/domain/repositories/IProductRepository.ts`
- `catalog/application/dtos/ProductDtos.ts`
- `inventory/domain/repositories/IStockRepository.ts`
- `inventory/application/dtos/InventoryDtos.ts`
- `sales/domain/repositories/ISaleRepository.ts`
- `sales/application/dtos/SaleDtos.ts`
- `restaurant/domain/repositories/ITableRepository.ts`
- `restaurant/application/dtos/RestaurantDtos.ts`
- `accounting/domain/repositories/IJournalRepository.ts`
- `accounting/application/dtos/AccountingDtos.ts`

---

## Pasos siguientes (en orden de prioridad)

### PASO 1 — Prerequisito: Levantar la DB
Ejecutar el schema SQL completo (definido en la sesión de domain model) contra PostgreSQL local.
Crear `.env` desde `.env.example` con `DATABASE_URL` y `JWT_SECRET`.
Verificar con `npm run dev` que el servidor arranca y `/health` responde.

### PASO 2 — Módulo Catalog
Implementar productos y categorías. Patrón a seguir (igual para todos los módulos):
```
1. infrastructure/repositories/ProductRepository.ts  (implementa IProductRepository)
2. application/commands/CreateProduct/CreateProductHandler.ts
3. application/queries/ListProducts/ListProductsHandler.ts
4. http/schemas/productSchemas.ts  (Zod)
5. http/ProductController.ts
6. http/catalog.routes.ts
7. Registrar en main.ts (línea ya comentada esperando)
```
Endpoints mínimos:
- `POST   /api/v1/products`
- `GET    /api/v1/products` (con búsqueda fuzzy por nombre/barcode)
- `GET    /api/v1/products/:id`
- `PATCH  /api/v1/products/:id`
- `DELETE /api/v1/products/:id` (soft delete)
- `POST   /api/v1/categories`
- `GET    /api/v1/categories`

### PASO 3 — Módulo Inventory (básico)
Solo stock_entries y stock_movements. Las OC (purchase orders) son PASO 5.
Endpoints mínimos:
- `GET  /api/v1/inventory` — niveles actuales de stock
- `POST /api/v1/inventory/adjust` — ajuste manual con auditoría

### PASO 4 — Módulo Sales (el core)
Este es el más crítico. La transacción ACID de venta toca:
sales → sale_items → payments → stock_entries → stock_movements → journal_entries
Todo en una sola transacción via UnitOfWork.
Endpoints mínimos:
- `POST /api/v1/cash-sessions`        — abrir turno
- `POST /api/v1/cash-sessions/:id/close` — cerrar turno
- `POST /api/v1/sales`                — crear venta (la transacción ACID)
- `GET  /api/v1/sales`                — listar por sesión
- `GET  /api/v1/sales/:id`
- `POST /api/v1/sales/:id/void`       — cancelar venta

### PASO 5 — Módulo Restaurant
Solo activar si tenant_config.modules incluye "TABLES".
- Zonas y mesas
- Órdenes y comandas
- KDS (Kitchen Display — SSE o WebSocket)

### PASO 6 — Módulo Accounting
Generado automáticamente via Domain Events (SaleClosedEvent → asiento).
El dueño también puede ver Balance General y Estado de Resultados.

### PASO 7 — Frontend
Decisión pendiente: React + Vite como PWA.
Starter: Vite + React + TypeScript + TailwindCSS.
Debe ser responsive y funcionar offline en el POS.

---

## Patrón de cada módulo (para trabajar solo)

Todos los módulos siguen exactamente este patrón. Ver módulo Auth como referencia completa:

```
module/
├── domain/
│   ├── entities/           ← Extiende Entity o AggregateRoot
│   ├── value-objects/      ← Extiende ValueObject
│   └── repositories/       ← Solo interfaces (I-prefijo)
├── application/
│   ├── commands/Name/      ← NameCommand.ts + NameHandler.ts
│   ├── queries/Name/       ← NameQuery.ts + NameHandler.ts (query directa a DB, sin entities)
│   └── dtos/               ← Input/Output types
├── infrastructure/
│   └── repositories/       ← Implementa las I-interfaces con pg pool
└── http/
    ├── schemas/            ← Zod schemas
    ├── Controller.ts
    └── routes.ts
```

**Regla de oro entre módulos:** Los módulos NO se importan entre sí directamente.
Si Inventory necesita reaccionar a una venta → escucha `SaleClosedEvent` del EventBus.
Esto es lo que permite trabajar en módulos en paralelo sin conflictos.
