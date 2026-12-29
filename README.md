# POS Startup — Monorepo

Sistema POS multi-tenant como SaaS para restaurantes y abarrotes.

## Estructura

```
pos-startup/
├── backend/          # API — Node.js + TypeScript + Fastify + PostgreSQL
├── frontend/         # PWA — React + Vite + TypeScript + TailwindCSS (próximamente)
└── packages/
    └── shared/       # Tipos compartidos entre front y back (próximamente)
```

## Stack

| Capa | Tecnología |
|------|-----------|
| Runtime | Node.js + TypeScript |
| Framework | Fastify |
| Base de datos | PostgreSQL |
| Validación | Zod |
| DI Container | tsyringe |
| Arquitectura | Modular Monolith + Clean Architecture + CQRS |

## Inicio rápido (Backend)

```bash
cd backend
cp .env.example .env     # Configurar DATABASE_URL y JWT_SECRET
npm install
npm run dev
```

## Módulos

| Módulo | Estado |
|--------|--------|
| Auth (registro, login, JWT) | ✅ Completo |
| Catalog (productos, categorías) | 🔧 En desarrollo |
| Inventory (stock, movimientos) | 📋 Planificado |
| Sales (ventas, pagos, turnos) | 📋 Planificado |
| Restaurant (mesas, comandas, KDS) | 📋 Planificado |
| Accounting (contabilidad automática) | 📋 Planificado |

## Modelo de negocio

**Freemium SaaS:**
- **FREE** — 1 usuario, 1 terminal
- **PRO** — por sucursal (ilimitado de usuarios)
- **ENTERPRISE** — multi-sucursal, soporte dedicado

## Deployment

VPS (Hetzner) + Docker Compose + Nginx
