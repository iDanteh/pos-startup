/**
 * Schema SQL completo del sistema POS.
 *
 * Por qué está embebido en TypeScript y no en un .sql:
 *   - tsx (dev) y tsc (prod) compilan solo .ts → un .sql externo requeriría
 *     paso de copia en el build. Al embeber la constante, el schema viaja con
 *     el bundle sin configuración extra.
 *   - Es idempotente: CREATE TABLE/INDEX IF NOT EXISTS → se puede ejecutar
 *     en cada arranque sin riesgo de perder datos.
 *   - Cuando el proyecto crezca y necesite migraciones versionadas, se puede
 *     migrar a node-pg-migrate o similar; por ahora tiempo-de-mercado > pureza.
 */
export const SCHEMA_SQL = /* sql */ `

-- ──────────────────────────────────────────────────────────────
-- EXTENSIONES
-- ──────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";   -- gen_random_uuid()


-- ══════════════════════════════════════════════════════════════
-- TENANT & AUTH
-- ══════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS tenants (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(150) NOT NULL,
  slug          VARCHAR(100) NOT NULL UNIQUE,
  business_type VARCHAR(20)  NOT NULL
                  CHECK (business_type IN ('RESTAURANT','GROCERY','RETAIL','PHARMACY')),
  rfc           VARCHAR(13),
  phone         VARCHAR(20),
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Configuración por tenant (1:1)
CREATE TABLE IF NOT EXISTS tenant_configs (
  tenant_id       UUID          PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  currency        VARCHAR(3)    NOT NULL DEFAULT 'MXN',
  timezone        VARCHAR(50)   NOT NULL DEFAULT 'America/Mexico_City',
  tax_rate        NUMERIC(5,4)  NOT NULL DEFAULT 0.1600,
  invoice_enabled BOOLEAN       NOT NULL DEFAULT FALSE,
  modules         JSONB         NOT NULL DEFAULT '[]',   -- ["TABLES","KITCHEN","DELIVERY"]
  printer_config  JSONB         NOT NULL DEFAULT '{}',
  behavior_flags  JSONB         NOT NULL DEFAULT '{}'
);

-- Plan SaaS del tenant
CREATE TABLE IF NOT EXISTS subscriptions (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE UNIQUE,
  plan       VARCHAR(20) NOT NULL DEFAULT 'FREE'
               CHECK (plan IN ('FREE','PRO','ENTERPRISE')),
  status     VARCHAR(20) NOT NULL DEFAULT 'TRIAL'
               CHECK (status IN ('TRIAL','ACTIVE','PAST_DUE','CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Roles por tenant (OWNER es sistema; los demás los crea el dueño)
CREATE TABLE IF NOT EXISTS roles (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name       VARCHAR(50) NOT NULL,
  is_system  BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, name)
);

-- Permisos granulares por rol
CREATE TABLE IF NOT EXISTS role_permissions (
  role_id    UUID        NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission VARCHAR(50) NOT NULL,
  PRIMARY KEY (role_id, permission)
);

-- Usuarios del tenant
CREATE TABLE IF NOT EXISTS users (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  pin_hash      VARCHAR(255),                -- PIN de 4 dígitos para el POS
  role_id       UUID         NOT NULL REFERENCES roles(id),
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  deleted_at    TIMESTAMPTZ,                 -- soft delete
  UNIQUE (tenant_id, email)
);


-- ══════════════════════════════════════════════════════════════
-- CATÁLOGO
-- ══════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS product_categories (
  id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  parent_id  UUID         REFERENCES product_categories(id),
  name       VARCHAR(100) NOT NULL,
  sort_order INTEGER      NOT NULL DEFAULT 0,
  is_active  BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, name)
);

CREATE TABLE IF NOT EXISTS products (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  category_id     UUID          REFERENCES product_categories(id),
  sku             VARCHAR(100),
  barcode         VARCHAR(100),
  name            VARCHAR(200)  NOT NULL,
  description     TEXT,
  unit            VARCHAR(10)   NOT NULL DEFAULT 'PIECE'
                    CHECK (unit IN ('PIECE','KG','GRAM','LITER','ML','BOX','PACK')),
  price           NUMERIC(12,2) NOT NULL DEFAULT 0,
  cost            NUMERIC(12,2) NOT NULL DEFAULT 0,
  avg_cost        NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax_rate        NUMERIC(5,4)  NOT NULL DEFAULT 0.1600,
  tax_included    BOOLEAN       NOT NULL DEFAULT TRUE,
  track_inventory BOOLEAN       NOT NULL DEFAULT TRUE,
  min_stock       NUMERIC(10,3),
  image_url       TEXT,
  is_active       BOOLEAN       NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, sku),
  UNIQUE (tenant_id, barcode)
);


-- ══════════════════════════════════════════════════════════════
-- INVENTARIO
-- ══════════════════════════════════════════════════════════════

-- Un negocio puede tener varias bodegas (almacén principal, sucursal, etc.)
CREATE TABLE IF NOT EXISTS warehouses (
  id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name       VARCHAR(100) NOT NULL,
  is_default BOOLEAN      NOT NULL DEFAULT FALSE,
  is_active  BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Nivel actual de stock (actualizado en cada movimiento)
CREATE TABLE IF NOT EXISTS stock_entries (
  product_id   UUID          NOT NULL REFERENCES products(id)   ON DELETE CASCADE,
  warehouse_id UUID          NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
  quantity     NUMERIC(10,3) NOT NULL DEFAULT 0,
  updated_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  PRIMARY KEY (product_id, warehouse_id)
);

-- Auditoría de movimientos (append-only, nunca se modifica)
CREATE TABLE IF NOT EXISTS stock_movements (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID          NOT NULL REFERENCES tenants(id)      ON DELETE CASCADE,
  product_id      UUID          NOT NULL REFERENCES products(id),
  warehouse_id    UUID          NOT NULL REFERENCES warehouses(id),
  type            VARCHAR(20)   NOT NULL
                    CHECK (type IN ('PURCHASE','SALE','ADJUSTMENT','TRANSFER','RETURN','WASTE','INITIAL')),
  quantity        NUMERIC(10,3) NOT NULL,           -- positivo = entrada, negativo = salida
  quantity_before NUMERIC(10,3) NOT NULL,
  quantity_after  NUMERIC(10,3) NOT NULL,
  unit_cost       NUMERIC(12,2),
  reference_type  VARCHAR(30),                      -- 'SALE', 'PURCHASE_ORDER', etc.
  reference_id    UUID,
  notes           TEXT,
  created_by      UUID          REFERENCES users(id),
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);


-- ══════════════════════════════════════════════════════════════
-- VENTAS
-- ══════════════════════════════════════════════════════════════

-- Turno/sesión de caja por terminal
CREATE TABLE IF NOT EXISTS cash_sessions (
  id           UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  terminal_id  VARCHAR(50)   NOT NULL,
  user_id      UUID          NOT NULL REFERENCES users(id),
  status       VARCHAR(10)   NOT NULL DEFAULT 'OPEN'
                 CHECK (status IN ('OPEN','CLOSED')),
  opening_cash NUMERIC(12,2) NOT NULL DEFAULT 0,
  closing_cash NUMERIC(12,2),
  opened_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  closed_at    TIMESTAMPTZ
);

-- Venta (cabecera)
CREATE TABLE IF NOT EXISTS sales (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID          NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  cash_session_id UUID          REFERENCES cash_sessions(id),
  terminal_id     VARCHAR(50),
  user_id         UUID          NOT NULL REFERENCES users(id),
  customer_id     UUID,                               -- FK a tabla customers (futuro)
  table_id        UUID,                               -- FK a restaurant_tables (futuro)
  status          VARCHAR(20)   NOT NULL DEFAULT 'OPEN'
                    CHECK (status IN ('OPEN','CLOSED','VOIDED')),
  channel         VARCHAR(20)   NOT NULL DEFAULT 'POS'
                    CHECK (channel IN ('POS','ONLINE','DELIVERY')),
  subtotal        NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax_amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  total           NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes           TEXT,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  closed_at       TIMESTAMPTZ
);

-- Líneas de la venta
CREATE TABLE IF NOT EXISTS sale_items (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id         UUID          NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id      UUID          NOT NULL REFERENCES products(id),
  unit_price      NUMERIC(12,2) NOT NULL,
  unit_cost       NUMERIC(12,2) NOT NULL DEFAULT 0,
  quantity        NUMERIC(10,3) NOT NULL,
  tax_rate        NUMERIC(5,4)  NOT NULL DEFAULT 0.1600,
  tax_included    BOOLEAN       NOT NULL DEFAULT TRUE,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  subtotal        NUMERIC(12,2) NOT NULL,
  tax_amount      NUMERIC(12,2) NOT NULL,
  total           NUMERIC(12,2) NOT NULL,
  notes           TEXT
);

-- Pagos de la venta (puede ser múltiples métodos)
CREATE TABLE IF NOT EXISTS payments (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id       UUID          NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  method        VARCHAR(20)   NOT NULL
                  CHECK (method IN ('CASH','CARD_CREDIT','CARD_DEBIT','TRANSFER','QR','VOUCHER')),
  amount        NUMERIC(12,2) NOT NULL,
  reference     VARCHAR(100),
  cash_tendered NUMERIC(12,2),                        -- Solo CASH
  cash_change   NUMERIC(12,2),                        -- Solo CASH
  processed_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);


-- ══════════════════════════════════════════════════════════════
-- RESTAURANTE (activar con módulo TABLES en tenant_config)
-- ══════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS zones (
  id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name       VARCHAR(100) NOT NULL,
  is_active  BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS restaurant_tables (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  zone_id          UUID        REFERENCES zones(id),
  number           INTEGER     NOT NULL,
  capacity         INTEGER     NOT NULL DEFAULT 4,
  status           VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE'
                     CHECK (status IN ('AVAILABLE','OCCUPIED','RESERVED','BLOCKED')),
  current_order_id UUID,                             -- FK circular, se establece al abrir orden
  is_active        BOOLEAN     NOT NULL DEFAULT TRUE,
  UNIQUE (tenant_id, number)
);

CREATE TABLE IF NOT EXISTS orders (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  table_id    UUID        REFERENCES restaurant_tables(id),
  waiter_id   UUID        REFERENCES users(id),
  status      VARCHAR(20) NOT NULL DEFAULT 'OPEN'
                CHECK (status IN ('OPEN','CLOSED','CANCELLED')),
  guest_count INTEGER     NOT NULL DEFAULT 1,
  notes       TEXT,
  opened_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at   TIMESTAMPTZ
);

-- Comanda = ticket de cocina (un ORDER puede generar varias comandas)
CREATE TABLE IF NOT EXISTS comandas (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  order_id   UUID        NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status     VARCHAR(20) NOT NULL DEFAULT 'PENDING'
               CHECK (status IN ('PENDING','PREPARING','READY','DELIVERED','CANCELLED')),
  sequence   INTEGER     NOT NULL DEFAULT 1,
  sent_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ready_at   TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS comanda_items (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  comanda_id UUID        NOT NULL REFERENCES comandas(id) ON DELETE CASCADE,
  product_id UUID        NOT NULL REFERENCES products(id),
  quantity   INTEGER     NOT NULL DEFAULT 1,
  modifiers  JSONB       NOT NULL DEFAULT '[]',
  notes      TEXT,
  status     VARCHAR(20) NOT NULL DEFAULT 'PENDING'
               CHECK (status IN ('PENDING','PREPARING','READY','DELIVERED','CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ══════════════════════════════════════════════════════════════
-- CONTABILIDAD (generado por Domain Events, edición manual opcional)
-- ══════════════════════════════════════════════════════════════

-- Plan de cuentas por tenant
CREATE TABLE IF NOT EXISTS accounts (
  id        UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID         NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  parent_id UUID         REFERENCES accounts(id),
  code      VARCHAR(20)  NOT NULL,
  name      VARCHAR(150) NOT NULL,
  type      VARCHAR(10)  NOT NULL
              CHECK (type IN ('ASSET','LIABILITY','EQUITY','REVENUE','EXPENSE')),
  is_system BOOLEAN      NOT NULL DEFAULT FALSE,
  is_active BOOLEAN      NOT NULL DEFAULT TRUE,
  UNIQUE (tenant_id, code)
);

-- Asiento contable (cabecera)
CREATE TABLE IF NOT EXISTS journal_entries (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      UUID        NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  description    TEXT        NOT NULL,
  reference_type VARCHAR(30),    -- 'SALE', 'PURCHASE_ORDER', 'REFUND', 'ADJUSTMENT'
  reference_id   UUID,
  created_by     UUID        REFERENCES users(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Líneas del asiento (partida doble: suma débitos = suma créditos)
CREATE TABLE IF NOT EXISTS journal_lines (
  id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_entry_id UUID          NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
  account_id       UUID          NOT NULL REFERENCES accounts(id),
  debit            NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (debit  >= 0),
  credit           NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (credit >= 0),
  description      TEXT,
  -- Regla de partida doble: un línea NO puede tener ambos > 0
  CONSTRAINT chk_debit_or_credit CHECK (NOT (debit > 0 AND credit > 0))
);


-- ══════════════════════════════════════════════════════════════
-- ÍNDICES DE RENDIMIENTO
-- ══════════════════════════════════════════════════════════════
-- Por qué índices aquí y no en las tablas: CREATE INDEX IF NOT EXISTS
-- es idempotente; PG solo los crea si no existen. Los índices GIN para
-- búsqueda full-text son la razón de tener pgcrypto + búsqueda fuzzy gratis.

CREATE INDEX IF NOT EXISTS idx_products_tenant
  ON products(tenant_id);

CREATE INDEX IF NOT EXISTS idx_products_barcode
  ON products(tenant_id, barcode) WHERE barcode IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_products_fulltext
  ON products USING gin(to_tsvector('spanish', name));

CREATE INDEX IF NOT EXISTS idx_sales_tenant_session
  ON sales(tenant_id, cash_session_id);

CREATE INDEX IF NOT EXISTS idx_sales_created
  ON sales(tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_stock_movements_product
  ON stock_movements(tenant_id, product_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_journal_entries_ref
  ON journal_entries(tenant_id, reference_type, reference_id);

CREATE INDEX IF NOT EXISTS idx_users_email
  ON users(tenant_id, email) WHERE deleted_at IS NULL;

-- ══════════════════════════════════════════════════════════════
-- MIGRACIONES INCREMENTALES (ADD COLUMN IF NOT EXISTS)
-- Se ejecutan después de los CREATE TABLE para que sean idempotentes.
-- ══════════════════════════════════════════════════════════════
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS avg_cost NUMERIC(12,2) NOT NULL DEFAULT 0;

ALTER TABLE sale_items
  ADD COLUMN IF NOT EXISTS unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0;

`
