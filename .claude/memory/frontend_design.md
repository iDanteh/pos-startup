---
name: Frontend Design System — Inspiración y decisiones
description: UI kits de referencia, tokens de diseño, estilo visual objetivo y stack de frontend decidido para el POS
type: project
---

## UI Kits de referencia (en D:\POS-Startup\)

El usuario tiene 3 UI kits como inspiración visual:

### 1. Return Desk Dashboard UI Kit ← LA MÁS VALIOSA
- **Qué es:** React + TypeScript + Tailwind v4 con código real, no solo Figma
- **Ruta:** `return-desk-dashboard-ui-kit_.../Return Desk Dashboard UI Kit/Return-Desk/`
- **Por qué importa:** Tiene `tokens.css` con design tokens completos + componentes listos (Button, Card, Badge, Input, Sidebar, AppShell, etc.)
- **Paleta:** Neutral/gris con acento lime (#d7f26b) — estética B2B SaaS profesional y limpia
- **Tipografía:** Inter Variable (UI) + Geist Mono (números/código)
- **Patrón clave:** Tailwind v4 como motor de utilidades pero con `@theme static` sobreescribiendo toda la paleta default → solo tokens del design system disponibles

### 2. Forecastly FP&A Forecasting Dashboard
- Solo archivo `.fig` — referencia visual de dashboards de datos

### 3. Verda ESG UI Kit
- Archivo `.fig` + fuente Instrument Sans — estilo editorial limpio

---

## Estilo visual objetivo del POS

**Mood:** B2B SaaS profesional, oscuro/neutro, denso en información pero sin sentirse saturado.

### Pantalla POS (terminal de venta)
- Fondo oscuro (#0f1117 o similar) — reduce fatiga ocular en turnos largos
- Grid de productos como tarjetas con imagen, nombre y precio grande
- Panel derecho: ticket actual con scroll, totales prominentes
- Botones de pago grandes (touch-friendly, mínimo 48px de alto)
- Números en **Geist Mono** — precio, cambio, totales
- Badge de estado del turno (ABIERTO / CERRADO) en la barra superior
- Indicador offline visible cuando no hay conexión

### Dashboard / reportes (vista del dueño)
- KPIs en cards grandes: ventas del día, ticket promedio, productos más vendidos
- Tablas con zebra striping sutil
- Gráficas simples (línea de ventas por día, barras por categoría)
- Acento lime/verde (#d7f26b) para highlights positivos
- Rojo suave para alertas (stock bajo, sesión sin cerrar)

### Gestión de catálogo / inventario
- Vista de lista densa con filtros laterales
- Búsqueda prominente siempre visible
- Formularios en panel lateral (drawer) — no navegar a otra página

### Kitchen Display System (restaurante)
- Fondo negro, texto blanco grande
- Cards de comandas con timer (cambia a rojo >15 min)
- Vista cuadrícula 3-4 columnas en pantallas grandes

---

## Decisión de diseño (tomada)

**NO usar Tailwind por defecto** — usarlo como motor de utilidades sobre un design system propio:

```
Tailwind v4 (@theme static que borra la paleta default)
  + tokens.css propios (colores, tipografía, radios, sombras, espaciados)
  → Resultado: utilidades semánticas (bg-shell, text-fg-secondary, rounded-12)
              en vez de bg-gray-50, text-gray-600, rounded-xl
```

**How to apply:** Cuando llegue el PASO 7 (frontend), usar Return Desk como referencia de arquitectura. Adaptar tokens y componentes, no copiar.

---

## Stack de frontend (confirmado)

- Vite + React + TypeScript
- Tailwind v4 (NO v3)
- Design tokens propios en `tokens.css` (inspirados en Return Desk)
- Inter Variable + Geist Mono (mismas fuentes que Return Desk)
- PWA con Service Worker para offline en el POS
- React Query para server state + Zustand para UI state
