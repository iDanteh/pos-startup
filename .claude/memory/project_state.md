---
name: Estado del Proyecto POS Startup
description: Arquitectura decidida, stack definido. 7 pasos del MVP completados. Frontend funcional con todas las pantallas principales. COGS + costo promedio implementados.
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
- **DI en módulos de negocio:** Poor Man's DI (el controller recibe Pool y construye sus handlers). Auth usa tsyringe; Catalog y en adelante no.

**Why:** Recursos propios, crecimiento orgánico, sin publicidad paga. El sistema debe ser vendible como SaaS.
**How to apply:** Siempre priorizar time-to-market sobre over-engineering. Decisiones arquitecturales ya están tomadas — no proponer cambios de stack sin motivo fuerte.

---

## Ubicación del proyecto

```
D:\POS-Startup\backend\     ← Backend API (Node.js + TypeScript)
```

---

## DB local

- **Motor:** PostgreSQL 17 en `localhost:5432` (escucha en IPv6 `::1`)
- **Base de datos:** `pos_startup`
- **Usuario / password:** `postgres` / `Lenin` (todo minúscula)
- **25+ tablas** creadas automáticamente al `npm run dev` (schema idempotente + ALTER TABLE IF NOT EXISTS para columnas nuevas)
- **Dependencias extra:** `dotenv` (carga `.env`) + `pino-pretty` (logger dev)

---

## Lo que está construido (100% funcional, compila sin errores)

### Shared Kernel — `src/shared/`
- `domain/Entity.ts`, `AggregateRoot.ts`, `ValueObject.ts`, `DomainEvent.ts`
- `domain/Result.ts` — Patrón Result<T,E> con ErrorCodes tipados
- `infrastructure/database/connection.ts` — Pool pg singleton
- `infrastructure/database/UnitOfWork.ts` — Transacciones ACID multi-repositorio
- `infrastructure/database/schema.ts` — 23 tablas SQL embebidas (idempotente)
- `infrastructure/database/migrate.ts` — Corre el schema antes de que Fastify arranque
- `infrastructure/events/EventBus.ts` — EventBus en memoria (swappeable)
- `http/middleware/auth.middleware.ts` — attachContext + requirePermission

### Módulo Auth (completo — 4 capas)
- `POST /api/v1/auth/register` — Crea tenant + config + suscripción FREE + rol OWNER + usuario en 1 tx ACID
- `POST /api/v1/auth/login` — Verifica credenciales, retorna JWT con permissions[]
- `GET  /health`

### Módulo Catalog (completo — 4 capas) ✅ NUEVO
- `POST   /api/v1/categories` — Crear categoría
- `GET    /api/v1/categories` — Listar categorías
- `POST   /api/v1/products` — Crear producto (valida barcode único)
- `GET    /api/v1/products` — Listar con búsqueda fuzzy (search, categoryId, page, limit)
- `GET    /api/v1/products/:id` — Detalle + margin calculado
- `PATCH  /api/v1/products/:id` — Actualizar (merge parcial)
- `DELETE /api/v1/products/:id` — Soft delete

### Documentación de ingeniería (en `.claude/memory/`)
- `module_building_guide.md` — 7 pasos comentados para construir cualquier módulo
- `diagrams.md` — 15 diagramas Mermaid (arquitectura, ER, flujos, estados)

---

## Pasos siguientes (en orden)

### ✅ PASO 1 — DB levantada
Schema ejecutado. `npm run dev` arranca, migra y responde `/health`.

### ✅ PASO 2 — Módulo Catalog
7 endpoints funcionales. Probados end-to-end: register → login → categoría → producto → búsqueda → patch → margen.

### ✅ PASO 3 — Módulo Inventory (básico)
3 endpoints funcionales. SELECT FOR UPDATE para ajustes atómicos. Warehouse default creado en la tx ACID de registro.
- `GET  /api/v1/inventory` — niveles de stock con JOIN, flag belowMinimum, filtro belowMinOnly
- `POST /api/v1/inventory/adjust` — ajuste manual con auditoría (newQuantity absoluta, no delta)
- `GET  /api/v1/inventory/warehouses` — listar almacenes del tenant
- RegisterTenantHandler ahora crea "Almacén Principal" (is_default=true) en la misma transacción ACID

### ✅ PASO 4 — Módulo Sales (completo)
Transacción ACID: SELECT FOR UPDATE en productos → INSERT sales/items/payments → stockRepo.adjust(client).
- `POST /api/v1/cash-sessions` — abrir turno (guard: una sola sesión OPEN por terminal)
- `POST /api/v1/cash-sessions/:id/close` — cerrar turno
- `GET  /api/v1/cash-sessions/current?terminalId=X` — sesión actual con totales acumulados
- `POST /api/v1/sales` — crear venta ACID (cálculo IVA correcto, validación de pago, descuento de stock en misma tx)
- `GET  /api/v1/sales` — listar (excluye VOIDED)
- `GET  /api/v1/sales/:id` — detalle con ítems y pagos
- `POST /api/v1/sales/:id/void` — anular + revertir stock en misma tx

### ✅ PASO 5 — Módulo Restaurant (backend completo)
Activado cuando `tenant_config.modules` incluye `"TABLES"`.
- `GET  /api/v1/zones` — listar zonas del tenant
- `GET  /api/v1/tables` — mesas con estado y orden activa
- `POST /api/v1/orders` — abrir orden (mesa → OCCUPIED atómico)
- `POST /api/v1/orders/:id/comandas` — agregar ticket de cocina (emite KDS SSE)
- `PATCH /api/v1/comandas/:id/status` — KDS actualiza estado comanda
- `GET  /api/v1/orders/:id/bill` — cuenta (ítems + IVA calculado)
- `POST /api/v1/orders/:id/close` — cerrar orden (mesa → AVAILABLE atómico)
- `GET  /api/v1/kds` — Server-Sent Events stream para pantalla de cocina
- KdsEvents.ts: singleton EventEmitter para SSE (swappeable por Redis en producción)
- 3 permisos: restaurant:read, restaurant:create, restaurant:kitchen
- Bug fix: PostgreSQL CASE $1 type-inference → pasar status como $4 separado
- **Frontend pendiente**: mapa de mesas, pantalla KDS, flujo de orden

### ✅ PASO 6 — Módulo Accounting (completo)
Partida doble automática vía Domain Events. Estado de resultados + libro diario.
- `SaleClosedEvent` / `SaleVoidedEvent` emitidos fire-and-forget después del commit
- `SaleClosedAccountingHandler`: asientos dobles en venta y reversión en anulación
  - Venta: DÉBITO Caja/Bancos, CRÉDITO Ingresos (subtotal) + CRÉDITO IVA + DÉBITO 5100 COGS / CRÉDITO 1300 Inventario
  - Anulación: reversa exacta incluyendo COGS
- `AccountingRepository`: save, findByCode, findAll, saveAccount, ensureDefaultAccounts
- Catálogo por defecto: 1100 Caja, 1200 Bancos, 1300 Inventario, 2100 IVA, 4100 Ingresos, 5100 Costo de Ventas
- 3 endpoints: GET /accounting/summary, GET /accounting/journal (paginado), GET /accounting/accounts
- Frontend: AccountingPage.tsx con KPIs, tablas por cuenta, libro diario paginado
- Nota: AccountingRepository no declara `implements` (save() con firmas distintas en las 2 interfaces)

### ✅ PASO 7 — Frontend (MVP funcional) + extras
Vite + React 19 + TypeScript + Tailwind v4 + tokens del Return Desk + dark mode para el POS.
- `/login` — autenticación con Zustand (authStore persiste en localStorage)
- `/register` — registro de nuevo tenant (público, fuera del ProtectedRoute)
- `/pos` — terminal dark: grid de productos, ticket en tiempo real, modal de pago con cambio
- `/dashboard` — KPIs del día + ventas recientes con refresh cada 30s
- `/catalog` — tabla + búsqueda + filtro; modal "Nuevo producto" (nombre, barcode, cat, precio, costo, IVA, inventario)
- `/catalog/import` — importación masiva por CSV con preview y validación por fila
- `/inventory` — tabla de stock con alertas, drawer de ajuste (soporta type: PURCHASE + unitCost)
- `/tables` — mapa de mesas (módulo TABLES activado), drawer de orden, KDS SSE
- `/kds` — pantalla de cocina SSE en tiempo real
- `/accounting` — estado de resultados + libro diario
- `/users` — gestión de usuarios (CRUD + roles), modal crear usuario
- `/settings` — configuración del negocio (nombre, IVA, timezone, módulos, plan)
- `/admin/login` + `/admin` — panel super-admin con autenticación por ADMIN_SECRET
- Stack: React Query + Zustand + lucide-react + clsx

### Módulos adicionales completados (fuera de los 7 pasos originales)

#### Importación CSV de productos
- `POST /api/v1/products/import` — body `{ rows: ImportProductRow[] }` (max 2000)
- find-or-create de categorías por nombre; ON CONFLICT skip en barcode duplicado
- Retorna `{ imported, skipped, errors: [{row, name, message}] }`

#### Gestión de usuarios
- Default roles en RegisterTenantHandler: CASHIER, WAITER, KITCHEN, MANAGER (con permisos específicos)
- `GET    /api/v1/users` — listar usuarios activos del tenant
- `GET    /api/v1/roles` — listar roles del tenant
- `POST   /api/v1/users` — crear usuario con rol
- `PATCH  /api/v1/users/:id` — actualizar (nombre, email, password, rol, isActive)
- `DELETE /api/v1/users/:id` — soft delete (guard: no auto-eliminar, no eliminar owner)

#### Configuración del negocio
- `GET   /api/v1/settings` — JOIN tenants + tenant_configs + subscriptions
- `PATCH /api/v1/settings` — dynamic SET ACID (nombre, RFC, teléfono, IVA, timezone, módulos)
- `modules` guardado como JSONB en tenant_configs (toggle TABLES/KITCHEN/DELIVERY)

#### Panel super-admin
- `GET   /api/v1/admin/tenants` — todos los tenants con plan/status/user_count
- `PATCH /api/v1/admin/tenants/:id` — toggle isActive
- Auth: Bearer `ADMIN_SECRET` (env var, default dev: `super-secret-admin-key-change-in-prod`)

#### COGS + Costo promedio ponderado
- `products.avg_cost` — columna nueva para costo promedio calculado (separado del `cost` manual)
- `sale_items.unit_cost` — snapshot del avg_cost al momento de la venta
- `AdjustStockHandler`: cuando `type=PURCHASE` + `unitCost` → recalcula avg_cost con fórmula weighted-avg
- Schema: `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` (idempotente para instancias existentes)

---

## Patrón de cada módulo (referencia Catalog)

```
module/
├── domain/repositories/     ← Snapshots (tipos planos) + I-interfaces
├── application/
│   ├── commands/<Accion>/   ← Command.ts + Handler.ts (recibe IRepo, retorna Result)
│   ├── queries/<Consulta>/  ← Handler.ts (recibe Pool directo, retorna DTOs)
│   └── dtos/
├── infrastructure/repositories/  ← implementa I-interfaces con SQL
└── http/
    ├── schemas/   ← Zod
    ├── Controller.ts  ← constructor(pool) inicializa TODO aquí
    └── routes.ts  ← attachContext + requirePermission
```

Regla entre módulos: **nunca importar de otro módulo — usar EventBus**.
