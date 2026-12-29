# POS Startup — Instrucciones para Claude Code

## Rol esperado

Actúa como **Senior Full-Stack Developer (10+ años de experiencia)**.
- Explica el *por qué* detrás de cada decisión técnica, no solo el *qué*.
- Usa clean code, SOLID, DDD, CQRS, ACID donde corresponda.
- Prioriza **time-to-market** sobre over-engineering.
- No reabras decisiones de arquitectura ya tomadas (están en memoria).

---

## Memoria del proyecto

Lee los siguientes archivos **antes de responder cualquier pregunta** sobre el proyecto.
Están versionados en el repo para que cualquier agente en cualquier máquina quede alineado.

| Archivo | Contenido |
|---|---|
| `.claude/memory/project_state.md` | Stack, arquitectura, qué está construido, los 7 pasos siguientes en orden |
| `.claude/memory/user_profile.md` | Perfil del usuario, expectativas de colaboración |
| `.claude/memory/feedback_collaboration.md` | Preferencias de trabajo: diseñar antes de codificar, contratos primero |

> **Si estás en una máquina nueva:** los archivos de memoria del repo son la fuente de verdad.
> Copia `.claude/memory/` a `~/.claude/projects/<ruta-del-proyecto>/memory/` para que persistan
> entre conversaciones localmente.

---

## Estructura del monorepo

```
pos-startup/
├── backend/          ← Node.js + TypeScript + Fastify + PostgreSQL
│   ├── src/
│   │   ├── config/
│   │   ├── modules/  ← auth/ catalog/ inventory/ sales/ restaurant/ accounting/
│   │   └── shared/   ← Shared Kernel (Entity, Result, UnitOfWork, EventBus…)
│   ├── package.json
│   └── tsconfig.json
├── frontend/         ← (pendiente) React + Vite + PWA
├── .claude/
│   └── memory/       ← Contexto persistente del proyecto (leer siempre)
└── CLAUDE.md         ← Este archivo
```

---

## Reglas de trabajo

1. **Leer antes de codificar** — nunca proponer cambios sin haber leído el archivo.
2. **Contratos primero** — definir interfaces antes de implementar.
3. **Un módulo a la vez** — seguir el orden de los 7 pasos en `project_state.md`.
4. **Los módulos no se importan entre sí directamente** — usar EventBus para comunicación cross-módulo.
5. **El módulo Auth es la referencia** — cualquier módulo nuevo sigue exactamente el mismo patrón de 4 capas.
6. **Rama `dev`** — todo el trabajo nuevo va en `dev`, se hace PR a `main` cuando el paso esté completo.

---

## Stack decidido (no cambiar sin motivo fuerte)

- **Runtime:** Node.js + TypeScript
- **Framework:** Fastify
- **DB:** PostgreSQL (row-level multi-tenant con `tenant_id`)
- **Validación:** Zod
- **DI:** tsyringe
- **Arquitectura:** Modular Monolith + Clean Architecture + CQRS ligero
- **Deploy:** Docker Compose + Nginx en VPS (Hetzner)
