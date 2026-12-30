---
name: Frontend Design System — Inspiración y decisiones
description: UI kits de referencia, tokens de diseño y stack de frontend decidido para el POS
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

## Decisión de diseño (tomada)

**NO usar Tailwind por defecto** — usarlo como motor de utilidades sobre un design system propio:

```
Tailwind v4 (@theme static que borra la paleta default)
  + tokens.css propios (colores, tipografía, radios, sombras, espaciados)
  → Resultado: utilidades semánticas (bg-shell, text-fg-secondary, rounded-12)
              en vez de bg-gray-50, text-gray-600, rounded-xl
```

**Por qué:** El Return Desk ya demuestra que esto funciona. Los tokens semánticos hacen el código más legible, el design system más mantenible, y el resultado visual más consistente y profesional.

**How to apply:** Cuando llegue el PASO 7 (frontend), usar Return Desk como referencia de arquitectura del design system. Adaptar tokens y componentes, no copiar. Mantener el mismo patrón de tokens.css + components/.

---

## Stack de frontend (confirmado)

- Vite + React + TypeScript
- Tailwind v4 (NO v3)
- Design tokens propios en `tokens.css` (inspirados en Return Desk)
- Inter Variable + Geist Mono (mismas fuentes que Return Desk)
- PWA con Service Worker para offline en el POS
