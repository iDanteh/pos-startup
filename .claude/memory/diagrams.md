---
name: Diagramas de arquitectura y diseño del sistema POS
description: Visualización completa del sistema — arquitectura, módulos, flujos, base de datos y comportamientos clave
type: project
---

# Diagramas del Sistema POS

> Los diagramas usan sintaxis **Mermaid**. Se renderizan automáticamente en GitHub
> y en VS Code con la extensión [Mermaid Preview](https://marketplace.visualstudio.com/items?itemName=bierner.markdown-mermaid).

---

## 1. Vista general del sistema

Muestra las piezas principales y cómo se relacionan de extremo a extremo.

```mermaid
flowchart TB
    subgraph Clientes["Clientes"]
        POS["🖥️ Terminal POS\n(React PWA)"]
        KDS["👨‍🍳 KDS Cocina\n(React PWA)"]
        Admin["📊 Dashboard\n(React PWA)"]
    end

    subgraph Backend["Backend — Modular Monolith (Node.js + Fastify)"]
        direction TB

        subgraph HTTP["Capa HTTP"]
            JWT["JWT Middleware\nattachContext"]
            Perm["Permission Guard\nrequirePermission"]
        end

        subgraph Modules["Módulos de Negocio (independientes entre sí)"]
            direction LR
            Auth["🔐 Auth\ntenants · users · roles"]
            Catalog["📦 Catalog\nproducts · categories"]
            Inventory["🏭 Inventory\nstock · movements"]
            Sales["💰 Sales\nventas · caja · pagos"]
            Restaurant["🍽️ Restaurant\nmesas · órdenes · KDS"]
            Accounting["📒 Accounting\nasientos · cuentas"]
        end

        subgraph Shared["Shared Kernel (compartido por todos los módulos)"]
            direction LR
            EventBus["EventBus\npub/sub en memoria"]
            UoW["UnitOfWork\ntransacciones ACID"]
            Result["Result&lt;T,E&gt;\nerrores tipados"]
            Pool["pg Pool\nconexiones DB"]
        end
    end

    DB[("🗄️ PostgreSQL 17\npos_startup\n23 tablas\nmulti-tenant")]

    POS & KDS & Admin -->|"HTTPS + JWT"| HTTP
    HTTP --> Modules
    Modules -->|"usan"| Shared
    Shared --> DB

    Sales -->|"SaleClosedEvent"| EventBus
    EventBus -->|"descuenta stock"| Inventory
    EventBus -->|"genera asiento"| Accounting
    Restaurant -->|"OrderClosedEvent"| Sales
```

---

## 2. Las 4 capas de Clean Architecture

Cada módulo está dividido en 4 capas. La regla fundamental: **las capas superiores solo conocen a las inferiores a través de interfaces, nunca directamente**.

```mermaid
flowchart LR
    subgraph L4["4 — HTTP Layer\n(entrada del sistema)"]
        direction TB
        R["routes.ts\ndefine URLs y permisos"]
        C["Controller.ts\ntraduce HTTP ↔ negocio"]
        Z["schemas/ Zod\nvalida en la frontera"]
    end

    subgraph L3["3 — Application Layer\n(qué debe pasar)"]
        direction TB
        CMD["Commands/\nmutaciones con reglas"]
        QRY["Queries/\nlecturas optimizadas"]
        DTO["dtos/\nformas de los datos"]
    end

    subgraph L2["2 — Domain Layer\n(qué puede existir)"]
        direction TB
        IFACE["IRepository\ncontrato (interfaz)"]
        SNAP["Snapshots\ntipos planos de datos"]
    end

    subgraph L1["1 — Infrastructure Layer\n(cómo se persiste)"]
        direction TB
        REPO["Repository.ts\nSQL concreto"]
        PG["PostgreSQL\npg Pool"]
    end

    L4 -->|"llama handlers"| L3
    L3 -->|"usa interfaces"| L2
    L2 -.->|"implementada por"| L1

    style L4 fill:#0f3460,color:#e0e0e0
    style L3 fill:#16213e,color:#e0e0e0
    style L2 fill:#1a1a2e,color:#e0e0e0
    style L1 fill:#533483,color:#e0e0e0
```

> **Por qué este orden importa:** Si cambias PostgreSQL por otro motor de DB, solo
> tocas L1 (Infrastructure). L2, L3 y L4 no se enteran del cambio.

---

## 3. Ciclo de vida de una request HTTP

Qué sucede exactamente desde que el cliente hace `POST /api/v1/products` hasta que recibe la respuesta.

```mermaid
sequenceDiagram
    actor C as Cliente (PWA)
    participant RT as routes.ts
    participant MW as Middleware
    participant CT as Controller
    participant HN as CommandHandler
    participant RP as Repository
    participant DB as PostgreSQL

    C->>RT: POST /api/v1/products\n{ name, price, cost }

    RT->>MW: attachContext(req)
    MW->>MW: jwt.verify(token)
    alt Token inválido o ausente
        MW-->>C: 401 Unauthorized
    end
    MW-->>RT: req.ctx = { tenantId, userId, permissions[] }

    RT->>MW: requirePermission('products:manage')
    alt Sin permiso
        MW-->>C: 403 Forbidden
    end

    RT->>CT: ctrl.create(req, reply)
    CT->>CT: CreateProductSchema.parse(req.body)
    alt Datos inválidos (Zod)
        CT-->>C: 400 { field, message }
    end

    CT->>HN: handler.execute({ ...body, tenantId })
    HN->>HN: Reglas de negocio\n(barcode único, precio ≥ 0...)
    alt Regla violada
        HN-->>CT: err({ code, message })
        CT-->>C: 409 / 400 { error }
    end

    HN->>RP: repo.save(snapshot)
    RP->>DB: INSERT products\nON CONFLICT DO UPDATE
    DB-->>RP: OK
    RP-->>HN: void

    HN-->>CT: ok({ productId })
    CT-->>C: 201 { productId }
```

---

## 4. CQRS — Por qué lecturas y escrituras van por caminos distintos

```mermaid
flowchart TB
    REQ["HTTP Request"]

    REQ -->|"POST · PATCH · DELETE\n(cambia estado)"| WRITE
    REQ -->|"GET\n(solo lee)"| READ

    subgraph WRITE["Camino de ESCRITURA (Command)"]
        direction TB
        CMD2["Command\n{ tenantId, datos... }"]
        HNDL["CommandHandler\n① valida reglas de negocio\n② construye Snapshot\n③ llama IRepository"]
        IREPO["IRepository\n(interfaz — no sabe de SQL)"]
        CONCREPO["Repository concreto\n(SQL: INSERT / UPDATE)"]
        UOW["UnitOfWork\nsi toca múltiples tablas\n→ transacción ACID"]
    end

    subgraph READ["Camino de LECTURA (Query)"]
        direction TB
        QHNDL["QueryHandler\nrecibe Pool directamente\nSQL optimizado con JOINs\npaginación incluida"]
        RDTO["ResponseDTO[]\n{ items, total, page }"]
    end

    DB[("PostgreSQL")]

    CMD2 --> HNDL --> IREPO
    IREPO -.implementada por.-> CONCREPO
    CONCREPO --> DB
    HNDL --> UOW --> DB

    QHNDL --> DB
    DB --> QHNDL --> RDTO

    style WRITE fill:#1a1a2e,color:#e0e0e0
    style READ fill:#0f3460,color:#e0e0e0
```

> **La clave de CQRS:** Los queries reciben el `Pool` directamente porque no necesitan
> pasar por el dominio — solo leen. El overhead de reconstruir entidades para una
> lectura es innecesario. Resultado: lecturas más rápidas, código más simple.

---

## 5. Comunicación entre módulos — EventBus

Los módulos **nunca se importan entre sí**. Se comunican publicando y escuchando eventos.

```mermaid
flowchart LR
    subgraph SalesM["Módulo Sales"]
        SH["CreateSaleHandler"]
        SE["SaleClosedEvent\n{ tenantId, saleId,\n  items[], total }"]
    end

    subgraph InvM["Módulo Inventory"]
        IL["SaleClosedListener\ndescuenta stock por ítem"]
    end

    subgraph AccM["Módulo Accounting"]
        AL["SaleClosedListener\ncrea asiento contable\ndébito Caja / crédito Ventas"]
    end

    EB["🔀 EventBus\n(pub/sub en memoria)\nPromise.allSettled → falla\nuno sin romper los demás"]

    SH -->|"publica después\ndel commit ACID"| SE
    SE --> EB
    EB -->|"notifica"| IL
    EB -->|"notifica"| AL

    style EB fill:#533483,color:#e0e0e0
    style SalesM fill:#16213e,color:#e0e0e0
    style InvM fill:#1a1a2e,color:#e0e0e0
    style AccM fill:#0f3460,color:#e0e0e0
```

> **Por qué `Promise.allSettled` en el EventBus:** Si el listener de Accounting falla,
> la venta ya está committed en la DB y no se debe revertir. Los listeners son
> efectos secundarios — independientes de la transacción principal.

---

## 6. Transacción ACID de una venta (el flujo más crítico)

La venta es la operación más compleja del sistema. Todas estas escrituras ocurren en **una sola transacción** — si falla cualquier paso, todo se revierte.

```mermaid
flowchart TD
    START(["POST /api/v1/sales\n{ items[], payments[], tableId? }"])

    VALIDATE["① Validaciones previas\n• sesión de caja abierta\n• productos activos\n• stock suficiente\n• pagos suman el total"]

    BEGIN["② UnitOfWork.begin()\n← transacción PostgreSQL iniciada"]

    subgraph TXN["Transacción ACID — todo o nada"]
        direction TB
        T1["INSERT sales\n(cabecera con totales)"]
        T2["INSERT sale_items × N\n(líneas con precio, cantidad, impuesto)"]
        T3["INSERT payments × M\n(efectivo, tarjeta, QR...)"]
        T4["UPDATE stock_entries\nquantity = quantity - vendido"]
        T5["INSERT stock_movements\n(auditoría append-only)"]
        T6["INSERT journal_entries\n(asiento contable)"]
        T7["INSERT journal_lines\nDébito: Caja +total\nCrédito: Ventas +subtotal\nCrédito: IVA +tax"]
        T1 --> T2 --> T3 --> T4 --> T5 --> T6 --> T7
    end

    COMMIT["③ UnitOfWork.commit()"]
    PUBLISH["④ eventBus.publish(SaleClosedEvent)"]
    OK(["201 { saleId, total, change }"])

    ROLLBACK["UnitOfWork.rollback()\nNINGÚN cambio en la DB"]
    ERR(["500 INTERNAL_ERROR"])

    START --> VALIDATE --> BEGIN --> TXN
    TXN --> COMMIT --> PUBLISH --> OK
    VALIDATE -->|"falla"| ERR
    TXN -->|"cualquier error SQL"| ROLLBACK --> ERR

    style TXN fill:#1a1a2e,color:#e0e0e0
    style ROLLBACK fill:#7f1d1d,color:#e0e0e0
    style OK fill:#14532d,color:#e0e0e0
    style ERR fill:#7f1d1d,color:#e0e0e0
```

---

## 7. Flujo de registro de tenant (Auth ACID)

Cuando un negocio se registra, 6 inserts ocurren en una sola transacción.

```mermaid
sequenceDiagram
    actor C as Nuevo negocio
    participant H as RegisterTenantHandler
    participant UoW as UnitOfWork (ACID)
    participant DB as PostgreSQL

    C->>H: POST /auth/register\n{ tenantName, slug, ownerEmail, ownerPassword }

    H->>DB: SELECT * FROM tenants WHERE slug = ?
    alt Slug ya existe
        H-->>C: 409 CONFLICT\n"El slug ya está en uso"
    end

    H->>H: Email.create(ownerEmail) — valida formato
    H->>H: bcrypt.hash(password, 12 rounds)

    H->>UoW: begin()

    UoW->>DB: INSERT tenants\n(id, name, slug, business_type)
    UoW->>DB: INSERT tenant_configs\n(MXN, America/Mexico_City, IVA 16%)
    UoW->>DB: INSERT subscriptions\n(plan=FREE, status=TRIAL)
    UoW->>DB: INSERT roles\n(OWNER, is_system=true) → roleId
    loop 12 permisos del OWNER
        UoW->>DB: INSERT role_permissions\n(sales:*, inventory:*, products:manage...)
    end
    UoW->>DB: INSERT users\n(email, bcrypt_hash, roleId)

    UoW->>DB: COMMIT

    H-->>C: 201 { tenantId, userId }

    note over C,DB: El dueño ya puede hacer login\ncon JWT que incluye los 12 permisos
```

---

## 8. Aislamiento multi-tenant

Una sola base de datos sirve a todos los negocios. El `tenant_id` es el guardia que separa los datos.

```mermaid
flowchart TB
    subgraph DB["PostgreSQL — pos_startup (una sola DB)"]
        subgraph TAB["Tabla products (ejemplo)"]
            R1["id=abc | tenant_id=AAA | name='Coca-Cola'"]
            R2["id=def | tenant_id=BBB | name='Coca-Cola'"]
            R3["id=ghi | tenant_id=AAA | name='Fanta'"]
            R4["id=jkl | tenant_id=CCC | name='Pepsi'"]
        end
    end

    subgraph TenantAAA["Tenant AAA — La Taquería"]
        UJWT_A["JWT → tenantId: AAA"]
        QUERY_A["SELECT * FROM products\nWHERE tenant_id = 'AAA'"]
        RES_A["Ve: Coca-Cola, Fanta"]
    end

    subgraph TenantBBB["Tenant BBB — Abarrotes Pérez"]
        UJWT_B["JWT → tenantId: BBB"]
        QUERY_B["SELECT * FROM products\nWHERE tenant_id = 'BBB'"]
        RES_B["Ve: Coca-Cola (su propio registro)"]
    end

    UJWT_A --> QUERY_A --> TAB
    UJWT_B --> QUERY_B --> TAB
    TAB --> RES_A
    TAB --> RES_B

    style TenantAAA fill:#1a1a2e,color:#e0e0e0
    style TenantBBB fill:#0f3460,color:#e0e0e0
```

> **El contrato del repositorio lo garantiza:** `findById(id, tenantId)` — si olvidaras
> pasar el `tenantId`, TypeScript marcaría el error en compilación.

---

## 9. Modelo Entidad-Relación — Módulo Auth

```mermaid
erDiagram
    tenants {
        uuid id PK
        varchar name
        varchar slug UK
        varchar business_type
        varchar rfc
        varchar phone
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    tenant_configs {
        uuid tenant_id PK FK
        varchar currency
        varchar timezone
        numeric tax_rate
        boolean invoice_enabled
        jsonb modules
        jsonb printer_config
        jsonb behavior_flags
    }

    subscriptions {
        uuid id PK
        uuid tenant_id FK UK
        varchar plan
        varchar status
        timestamptz created_at
    }

    roles {
        uuid id PK
        uuid tenant_id FK
        varchar name
        boolean is_system
        timestamptz created_at
    }

    role_permissions {
        uuid role_id PK FK
        varchar permission PK
    }

    users {
        uuid id PK
        uuid tenant_id FK
        varchar name
        varchar email
        varchar password_hash
        varchar pin_hash
        uuid role_id FK
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    tenants ||--|| tenant_configs : "tiene config"
    tenants ||--|| subscriptions  : "tiene plan"
    tenants ||--o{ roles          : "define roles"
    tenants ||--o{ users          : "tiene usuarios"
    roles   ||--o{ role_permissions : "tiene permisos"
    roles   ||--o{ users           : "asignado a"
```

---

## 10. Modelo Entidad-Relación — Catálogo e Inventario

```mermaid
erDiagram
    product_categories {
        uuid id PK
        uuid tenant_id FK
        uuid parent_id FK
        varchar name
        int sort_order
        boolean is_active
    }

    products {
        uuid id PK
        uuid tenant_id FK
        uuid category_id FK
        varchar sku UK
        varchar barcode UK
        varchar name
        text description
        varchar unit
        numeric price
        numeric cost
        numeric tax_rate
        boolean tax_included
        boolean track_inventory
        numeric min_stock
        text image_url
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    warehouses {
        uuid id PK
        uuid tenant_id FK
        varchar name
        boolean is_default
        boolean is_active
    }

    stock_entries {
        uuid product_id PK FK
        uuid warehouse_id PK FK
        numeric quantity
        timestamptz updated_at
    }

    stock_movements {
        uuid id PK
        uuid tenant_id FK
        uuid product_id FK
        uuid warehouse_id FK
        varchar type
        numeric quantity
        numeric quantity_before
        numeric quantity_after
        numeric unit_cost
        varchar reference_type
        uuid reference_id
        text notes
        uuid created_by FK
        timestamptz created_at
    }

    product_categories ||--o{ product_categories : "subcategorías"
    product_categories ||--o{ products            : "agrupa"
    products           ||--o{ stock_entries        : "stock actual"
    products           ||--o{ stock_movements      : "historial"
    warehouses         ||--o{ stock_entries        : "ubicación"
    warehouses         ||--o{ stock_movements      : "ubicación"
```

---

## 11. Modelo Entidad-Relación — Ventas

```mermaid
erDiagram
    cash_sessions {
        uuid id PK
        uuid tenant_id FK
        varchar terminal_id
        uuid user_id FK
        varchar status
        numeric opening_cash
        numeric closing_cash
        timestamptz opened_at
        timestamptz closed_at
    }

    sales {
        uuid id PK
        uuid tenant_id FK
        uuid cash_session_id FK
        varchar terminal_id
        uuid user_id FK
        uuid customer_id
        uuid table_id
        varchar status
        varchar channel
        numeric subtotal
        numeric tax_amount
        numeric discount_amount
        numeric total
        text notes
        timestamptz created_at
        timestamptz closed_at
    }

    sale_items {
        uuid id PK
        uuid sale_id FK
        uuid product_id FK
        numeric unit_price
        numeric quantity
        numeric tax_rate
        boolean tax_included
        numeric discount_amount
        numeric subtotal
        numeric tax_amount
        numeric total
        text notes
    }

    payments {
        uuid id PK
        uuid sale_id FK
        varchar method
        numeric amount
        varchar reference
        numeric cash_tendered
        numeric cash_change
        timestamptz processed_at
    }

    cash_sessions ||--o{ sales      : "contiene"
    sales          ||--o{ sale_items : "líneas"
    sales          ||--o{ payments   : "cobros"
```

---

## 12. Modelo Entidad-Relación — Restaurante

```mermaid
erDiagram
    zones {
        uuid id PK
        uuid tenant_id FK
        varchar name
        boolean is_active
    }

    restaurant_tables {
        uuid id PK
        uuid tenant_id FK
        uuid zone_id FK
        int number UK
        int capacity
        varchar status
        uuid current_order_id
        boolean is_active
    }

    orders {
        uuid id PK
        uuid tenant_id FK
        uuid table_id FK
        uuid waiter_id FK
        varchar status
        int guest_count
        text notes
        timestamptz opened_at
        timestamptz closed_at
    }

    comandas {
        uuid id PK
        uuid tenant_id FK
        uuid order_id FK
        varchar status
        int sequence
        timestamptz sent_at
        timestamptz ready_at
    }

    comanda_items {
        uuid id PK
        uuid comanda_id FK
        uuid product_id FK
        int quantity
        jsonb modifiers
        text notes
        varchar status
        timestamptz created_at
    }

    zones              ||--o{ restaurant_tables : "agrupa"
    restaurant_tables  ||--o{ orders            : "tiene"
    orders             ||--o{ comandas          : "genera"
    comandas           ||--o{ comanda_items     : "contiene"
```

---

## 13. Modelo Entidad-Relación — Contabilidad

```mermaid
erDiagram
    accounts {
        uuid id PK
        uuid tenant_id FK
        uuid parent_id FK
        varchar code UK
        varchar name
        varchar type
        boolean is_system
        boolean is_active
    }

    journal_entries {
        uuid id PK
        uuid tenant_id FK
        text description
        varchar reference_type
        uuid reference_id
        uuid created_by FK
        timestamptz created_at
    }

    journal_lines {
        uuid id PK
        uuid journal_entry_id FK
        uuid account_id FK
        numeric debit
        numeric credit
        text description
    }

    accounts       ||--o{ accounts       : "cuentas padre/hijo"
    accounts       ||--o{ journal_lines  : "afectada en"
    journal_entries ||--o{ journal_lines : "partida doble"
```

> **Regla de partida doble:** En cada `journal_entry`, la suma de todos los `debit`
> debe ser igual a la suma de todos los `credit`. Esto se valida en el handler de
> contabilidad antes de hacer el INSERT.

---

## 14. Mapa de permisos por módulo

Qué permiso se requiere para cada grupo de operaciones.

```mermaid
flowchart LR
    subgraph Permisos["Permisos del sistema"]
        P1["sales:create"]
        P2["sales:refund"]
        P3["sales:discount"]
        P4["inventory:read"]
        P5["inventory:write"]
        P6["products:manage"]
        P7["reports:view"]
        P8["reports:export"]
        P9["accounting:view"]
        P10["accounting:write"]
        P11["users:manage"]
        P12["config:manage"]
    end

    subgraph Endpoints["Endpoints protegidos"]
        E1["POST /sales"]
        E2["POST /sales/:id/void"]
        E3["GET  /inventory"]
        E4["POST /inventory/adjust"]
        E5["POST/PATCH/DELETE /products"]
        E6["GET  /reports/*"]
        E7["GET  /accounting/*"]
        E8["POST /users"]
    end

    P1 --> E1
    P2 --> E2
    P4 --> E3
    P5 --> E4
    P6 --> E5
    P7 --> E6
    P9 --> E7
    P11 --> E8

    OWNER["Rol OWNER\n(creado en registro)"]
    OWNER -->|"tiene los 12"| Permisos
```

---

## 15. Estados de las entidades clave

### Estado de una Venta

```mermaid
stateDiagram-v2
    [*] --> OPEN : POST /sales\n(crea venta abierta)
    OPEN --> CLOSED : todos los ítems\npagados completamente
    OPEN --> VOIDED : POST /sales/:id/void\n(antes de cerrar)
    CLOSED --> [*]
    VOIDED --> [*]

    note right of CLOSED
        Dispara SaleClosedEvent
        → Inventory descuenta stock
        → Accounting crea asiento
    end note
```

### Estado de una Mesa (Restaurante)

```mermaid
stateDiagram-v2
    [*] --> AVAILABLE : mesa libre
    AVAILABLE --> OCCUPIED  : POST /orders (abrir orden)
    AVAILABLE --> RESERVED  : reservación
    OCCUPIED  --> AVAILABLE : orden cerrada y cobrada
    RESERVED  --> OCCUPIED  : cliente llega
    OCCUPIED  --> BLOCKED   : mantenimiento
    BLOCKED   --> AVAILABLE : mantenimiento finalizado
```

### Estado de una Comanda (Cocina)

```mermaid
stateDiagram-v2
    [*] --> PENDING    : mesero envía comanda
    PENDING    --> PREPARING : cocina acepta
    PREPARING  --> READY     : plato listo
    READY      --> DELIVERED : mesero entrega
    PENDING    --> CANCELLED : cancelado antes de preparar
    PREPARING  --> CANCELLED : cancelado (raro, con motivo)
    DELIVERED  --> [*]
    CANCELLED  --> [*]
```

### Estado de una Sesión de Caja

```mermaid
stateDiagram-v2
    [*] --> OPEN   : POST /cash-sessions\n(cajero abre turno con efectivo inicial)
    OPEN --> CLOSED : POST /cash-sessions/:id/close\n(cajero cierra con conteo final)
    CLOSED --> [*]

    note right of OPEN
        Solo se pueden crear ventas
        dentro de una sesión OPEN
    end note
```

---

## Resumen visual de dependencias entre módulos

```mermaid
flowchart TD
    Auth["🔐 Auth\n(base de todo)"]

    Catalog["📦 Catalog\n(productos y categorías)"]

    Inventory["🏭 Inventory\n(necesita products de Catalog)"]

    Sales["💰 Sales\n(necesita products + stock)"]

    Restaurant["🍽️ Restaurant\n(extiende Sales con mesas)"]

    Accounting["📒 Accounting\n(recibe eventos de Sales)"]

    Auth -->|"JWT + permissions"| Catalog
    Auth -->|"JWT + permissions"| Inventory
    Auth -->|"JWT + permissions"| Sales
    Auth -->|"JWT + permissions"| Restaurant
    Auth -->|"JWT + permissions"| Accounting

    Catalog -->|"EventBus: NO importa directo\nInventory escucha ProductDeletedEvent"| Inventory
    Sales -->|"EventBus: SaleClosedEvent"| Inventory
    Sales -->|"EventBus: SaleClosedEvent"| Accounting
    Restaurant -->|"EventBus: OrderClosedEvent → crea venta"| Sales

    style Auth fill:#533483,color:#e0e0e0
    style Sales fill:#0f3460,color:#e0e0e0
```

> **Cómo leer este diagrama:** Las flechas sólidas son dependencias lógicas
> (Sales necesita que existan products). Pero en el código, **ningún módulo importa
> código de otro** — toda comunicación pasa por el EventBus o por la DB compartida.
