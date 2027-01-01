---
name: Estado del Proyecto POS Startup
description: Arquitectura decidida, stack definido, backend con Auth + Catalog funcionales, DB auto-migrada al arrancar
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

## Lo que está construido (100% funcional, compila sin errores)

### Shared Kernel — `src/shared/`
- `domain/Entity.ts` — Clase base para entidades con UUID
- `domain/AggregateRoot.ts` — Extiende Entity, maneja Domain Events
- `domain/ValueObject.ts` — Inmutable, comparación por valor
- `domain/DomainEvent.ts` + `BaseDomainEvent`
- `domain/Result.ts` — Patrón Result<T,E> con todos los ErrorCodes tipados
- `infrastructure/database/connection.ts` — Pool pg singleton
- `infrastructure/database/UnitOfWork.ts` — Transacciones ACID multi-repositorio
- `infrastructure/database/schema.ts` — Schema SQL completo (23 tablas, embebido en TS)
- `infrastructure/database/migrate.ts` — Corre el schema al arrancar (idempotente)
- `infrastructure/events/EventBus.ts` — EventBus en memoria (swappeable)
- `http/middleware/auth.middleware.ts` — attachContext + requirePermission

### DB local
- PostgreSQL 17 en `localhost:5432` (IPv6 `::1`)
- Base de datos: `pos_startup`
- Usuario: `postgres` / password: `Lenin` (todo minúscula)
- 23 tablas creadas automáticamente al `npm run dev`

### Módulo Auth (completo, las 4 capas)
- `POST /api/v1/auth/register` — Crea tenant + config + suscripción FREE + rol OWNER + usuario en 1 transacción ACID
- `POST /api/v1/auth/login` — Verifica credenciales, retorna JWT con permissions[]
- `GET  /health` — Health check

### Módulo Catalog (completo, las 4 capas) ← NUEVO
- `POST   /api/v1/categories` — Crear categoría
- `GET    /api/v1/categories` — Listar categorías
- `POST   /api/v1/products` — Crear producto
- `GET    /api/v1/products` — Listar con búsqueda fuzzy (search, categoryId, page, limit)
- `GET    /api/v1/products/:id` — Detalle
- `PATCH  /api/v1/products/:id` — Actualizar (merge parcial, solo campos enviados)
- `DELETE /api/v1/products/:id` — Soft delete (is_active = FALSE)

Probado manualmente: registro → login → crear categoría → crear producto → buscar → actualizar precio → verificar margen.

---

## Pasos siguientes (en orden de prioridad)

### ✅ PASO 1 — DB levantada
✅ Schema SQL ejecutado. `npm run dev` arranca, migra y responde `/health`.

### ✅ PASO 2 — Módulo Catalog
✅ Productos y categorías implementados con los 7 endpoints.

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

### PASO 5 — Módulo Restaurant
Solo activar si tenant_config.modules incluye "TABLES".
- Zonas y mesas
- Órdenes y comandas
- KDS (Kitchen Display — SSE o WebSocket)

### PASO 6 — Módulo Accounting
Generado automáticamente via Domain Events (SaleClosedEvent → asiento).
El dueño también puede ver Balance General y Estado de Resultados.

### PASO 7 — Frontend
React + Vite + TypeScript + Tailwind v4 + design tokens propios.
Ver `frontend_design.md` para el estilo visual objetivo.

---

## Patrón de cada módulo (referencia para trabajar solo)

Todos los módulos siguen exactamente este patrón. Ver módulo Catalog como referencia de módulo de negocio (Auth usa tsyringe; los demás no):

```
module/
├── domain/
│   └── repositories/       ← Solo interfaces + Snapshots (tipos planos, no entidades)
├── application/
│   ├── commands/Name/       ← NameCommand.ts + NameHandler.ts
│   ├── queries/Name/        ← NameHandler.ts (recibe Pool directo, retorna DTOs)
│   └── dtos/                ← Input/Output types
├── infrastructure/
│   └── repositories/       ← Implementa las I-interfaces con pg pool
└── http/
    ├── schemas/             ← Zod schemas + tipos inferidos
    ├── Controller.ts        ← Poor Man's DI: recibe Pool, construye handlers
    └── routes.ts            ← attachContext + requirePermission por endpoint
```

**Regla de oro entre módulos:** Los módulos NO se importan entre sí directamente.
Si Inventory necesita reaccionar a una venta → escucha `SaleClosedEvent` del EventBus.
