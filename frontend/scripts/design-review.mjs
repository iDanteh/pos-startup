#!/usr/bin/env node
/**
 * ─────────────────────────────────────────────────────────────────────────────
 * Design Review — POS Startup
 * ─────────────────────────────────────────────────────────────────────────────
 * Toma capturas de pantalla de todas las páginas del sistema POS y las envía
 * a Gemini para análisis UX/UI profesional. Genera un reporte Markdown
 * con hallazgos priorizados listos para implementar.
 *
 * Uso:
 *   GEMINI_API_KEY=AIza... node scripts/design-review.mjs
 *   node scripts/design-review.mjs --page pos
 *   node scripts/design-review.mjs --base-url http://localhost:5174
 *
 * Variables de entorno:
 *   GEMINI_API_KEY   (requerido) — obtener en aistudio.google.com
 *   BASE_URL         (opcional)  — default: http://localhost:5174
 *   LOGIN_SLUG       (opcional)  — default: demo
 *   LOGIN_EMAIL      (opcional)  — default: owner@demo.com
 *   LOGIN_PASSWORD   (opcional)  — default: secret123
 * ─────────────────────────────────────────────────────────────────────────────
 */

import puppeteer    from 'puppeteer'
import { GoogleGenerativeAI } from '@google/generative-ai'
import fs           from 'fs/promises'
import path         from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// ── Configuración ────────────────────────────────────────────────────────────

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:5174'

const CREDENTIALS = {
  slug:     process.env.LOGIN_SLUG     ?? 'demo',
  email:    process.env.LOGIN_EMAIL    ?? 'owner@demo.com',
  password: process.env.LOGIN_PASSWORD ?? 'secret123',
}

/** Todas las páginas a analizar */
const ALL_PAGES = [
  {
    id:       'login',
    label:    'Login / Acceso',
    path:     '/login',
    needAuth: false,
    context:  'Pantalla de inicio de sesión. Primer contacto del usuario con el sistema.',
    viewport: { width: 1280, height: 800 },
  },
  {
    id:       'pos',
    label:    'Terminal POS (dark)',
    path:     '/pos',
    needAuth: true,
    context:  'Terminal de punto de venta en modo oscuro. Se usa en pantallas táctiles en el mostrador. El cajero pasa turnos completos aquí. Velocidad y claridad son críticas.',
    viewport: { width: 1440, height: 900 },
    waitFor:  '.pos-dark',
  },
  {
    id:       'dashboard',
    label:    'Dashboard / KPIs',
    path:     '/dashboard',
    needAuth: true,
    context:  'Panel de control con métricas del día. Lo ve el dueño o gerente para tomar decisiones rápidas.',
    viewport: { width: 1280, height: 800 },
  },
  {
    id:       'catalog',
    label:    'Catálogo de Productos',
    path:     '/catalog',
    needAuth: true,
    context:  'Gestión de productos: búsqueda, categorías, tabla con precios y márgenes.',
    viewport: { width: 1280, height: 800 },
  },
  {
    id:       'inventory',
    label:    'Inventario / Stock',
    path:     '/inventory',
    needAuth: true,
    context:  'Control de inventario con alertas de stock mínimo y ajuste inline de cantidades.',
    viewport: { width: 1280, height: 800 },
  },
]

// ── Prompt de análisis por pantalla ─────────────────────────────────────────

function buildPagePrompt(page) {
  return `
Eres un diseñador UX/UI senior con experiencia en sistemas POS (Point of Sale) para pequeñas y medianas empresas en México.

Analiza esta captura de pantalla de la página "${page.label}".

Contexto de uso:
${page.context}

Stack tecnológico: React 19, Tailwind CSS v4, Indigo como color de marca, tipografía Inter.
Audiencia: dueños de restaurantes y abarrotes, cajeros, gerentes. Rango de edad 25-55.
Dispositivos: pantallas táctiles de 15" en el mostrador, laptops, tablets.

Evalúa los siguientes aspectos y responde en formato JSON estricto (sin markdown, solo el objeto JSON):

{
  "page": "${page.id}",
  "score_overall": <número del 1 al 10>,
  "summary": "<resumen ejecutivo de 2-3 oraciones>",
  "strengths": [
    "<punto positivo 1>",
    "<punto positivo 2>"
  ],
  "issues": [
    {
      "priority": "CRITICAL|HIGH|MEDIUM|LOW",
      "category": "Color|Typography|Spacing|Layout|Accessibility|UX Flow|Components|Branding",
      "title": "<título corto del problema>",
      "description": "<descripción del problema y por qué afecta la experiencia>",
      "suggestion": "<solución concreta y específica con valores CSS/Tailwind cuando aplique>"
    }
  ],
  "quick_wins": [
    "<mejora que toma menos de 30 minutos de implementar>"
  ]
}

Sé específico: menciona clases de Tailwind, valores de color, tamaños de fuente concretos.
Prioriza problemas que afecten la usabilidad real del cajero o del dueño.
`.trim()
}

// ── Prompt de análisis de consistencia global ────────────────────────────────

const CONSISTENCY_PROMPT = `
Eres un diseñador UX/UI senior evaluando la consistencia global de un sistema POS para México.

Has visto todas las pantallas del sistema. Ahora analiza la COHERENCIA entre ellas.

Responde en formato JSON estricto:

{
  "score_consistency": <número del 1 al 10>,
  "design_system_assessment": "<evaluación del sistema de diseño general>",
  "inconsistencies": [
    {
      "priority": "HIGH|MEDIUM|LOW",
      "description": "<descripción de la inconsistencia entre pantallas>",
      "affected_pages": ["<page_id>"],
      "fix": "<cómo homologar>"
    }
  ],
  "brand_coherence": "<evaluación de si el sistema se siente como un producto unificado>",
  "top_3_improvements": [
    "<mejora sistémica más impactante>",
    "<segunda mejora>",
    "<tercera mejora>"
  ]
}
`.trim()

// ── Helpers ──────────────────────────────────────────────────────────────────

function log(msg, type = 'info') {
  const icons = { info: '→', success: '✓', warning: '⚠', error: '✗', step: '◆' }
  const icon = icons[type] ?? '·'
  console.log(`  ${icon} ${msg}`)
}

function hr() {
  console.log('\n' + '─'.repeat(60) + '\n')
}

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms))
}

/** Lee una imagen de disco y la convierte al formato que espera Gemini */
async function imageToGeminiPart(filePath) {
  const data       = await fs.readFile(filePath)
  const base64data = data.toString('base64')
  return {
    inlineData: {
      data:     base64data,
      mimeType: 'image/png',
    },
  }
}

// ── Login automático ─────────────────────────────────────────────────────────

async function doLogin(page) {
  log('Navegando a /login…')
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2', timeout: 30_000 })

  // Rellena slug
  await page.locator('input[autocomplete="organization"]').fill(CREDENTIALS.slug)
  // Rellena email
  await page.locator('input[type="email"]').fill(CREDENTIALS.email)
  // Rellena password
  await page.locator('input[type="password"]').fill(CREDENTIALS.password)

  // Clic en "Iniciar sesión"
  await page.locator('button[type="submit"]').click()

  // Espera a que el token llegue a localStorage (navegamos al POS)
  await page.waitForFunction(
    () => !!localStorage.getItem('pos_token'),
    { timeout: 10_000 },
  )
  log('Login exitoso', 'success')
}

// ── Captura de pantalla ───────────────────────────────────────────────────────

async function captureScreen(browser, pageConfig, screenshotsDir, isLoggedIn) {
  const page = await browser.newPage()
  await page.setViewport(pageConfig.viewport)

  try {
    if (pageConfig.needAuth && !isLoggedIn) {
      throw new Error('Esta página requiere login previo')
    }

    log(`Navegando a ${pageConfig.path}…`)
    await page.goto(`${BASE_URL}${pageConfig.path}`, {
      waitUntil: 'networkidle2',
      timeout:   30_000,
    })

    // Espera selector específico si está definido
    if (pageConfig.waitFor) {
      await page.waitForSelector(pageConfig.waitFor, { timeout: 5_000 }).catch(() => {})
    }

    // Pequeña pausa para que los estilos y animaciones terminen
    await sleep(800)

    const filePath = path.join(screenshotsDir, `${pageConfig.id}.png`)
    await page.screenshot({ path: filePath, fullPage: false })
    log(`Screenshot guardado: screenshots/${pageConfig.id}.png`, 'success')

    return filePath

  } finally {
    await page.close()
  }
}

// ── Análisis con Gemini ───────────────────────────────────────────────────────

async function analyzeWithGemini(model, imagePath, pageConfig) {
  log(`Enviando a Gemini: ${pageConfig.label}…`)

  const imagePart = await imageToGeminiPart(imagePath)

  const result   = await model.generateContent([buildPagePrompt(pageConfig), imagePart])
  const rawText  = result.response.text().trim()

  // Extraer solo el JSON (Gemini a veces añade texto extra)
  const jsonMatch = rawText.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error(`Gemini no devolvió JSON válido para ${pageConfig.id}`)

  return JSON.parse(jsonMatch[0])
}

async function analyzeConsistency(model, imagePaths) {
  log('Analizando consistencia entre pantallas…')

  const imageParts = await Promise.all(imagePaths.map(imageToGeminiPart))

  const result  = await model.generateContent([CONSISTENCY_PROMPT, ...imageParts])
  const rawText = result.response.text().trim()

  const jsonMatch = rawText.match(/\{[\s\S]*\}/)
  if (!jsonMatch) return null

  return JSON.parse(jsonMatch[0])
}

// ── Generación del reporte Markdown ─────────────────────────────────────────

function priorityEmoji(p) {
  return { CRITICAL: '🔴', HIGH: '🟠', MEDIUM: '🟡', LOW: '🔵' }[p] ?? '⚪'
}

function generateReport(analyses, consistency, pageDefs) {
  const now = new Date().toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' })
  const lines = []

  lines.push(`# Design Review — POS Startup`)
  lines.push(`**Generado:** ${now} · **Herramienta:** Gemini + Puppeteer\n`)
  lines.push('---\n')

  // Resumen ejecutivo
  lines.push('## Resumen ejecutivo\n')
  const scores = analyses.map(a => a.score_overall).filter(Boolean)
  const avg    = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : 'N/A'
  lines.push(`| Métrica | Valor |`)
  lines.push(`|---|---|`)
  lines.push(`| Promedio de calidad visual | **${avg} / 10** |`)
  if (consistency) {
    lines.push(`| Consistencia entre pantallas | **${consistency.score_consistency} / 10** |`)
  }
  lines.push(`| Páginas analizadas | ${analyses.length} |`)
  lines.push(`| Issues encontrados | ${analyses.flatMap(a => a.issues ?? []).length} |\n`)

  // Conteo de prioridades
  const allIssues = analyses.flatMap(a => a.issues ?? [])
  const byCrit = ['CRITICAL','HIGH','MEDIUM','LOW'].map(p => ({
    p, count: allIssues.filter(i => i.priority === p).length,
  })).filter(x => x.count > 0)

  if (byCrit.length) {
    lines.push('### Distribución de issues\n')
    byCrit.forEach(({ p, count }) => lines.push(`${priorityEmoji(p)} **${p}:** ${count}`))
    lines.push('')
  }

  // Top 3 mejoras sistémicas
  if (consistency?.top_3_improvements?.length) {
    lines.push('### Top 3 mejoras sistémicas\n')
    consistency.top_3_improvements.forEach((tip, i) => {
      lines.push(`${i + 1}. ${tip}`)
    })
    lines.push('')
  }

  lines.push('---\n')

  // Análisis por página
  lines.push('## Análisis por pantalla\n')

  for (const analysis of analyses) {
    const def = pageDefs.find(p => p.id === analysis.page)
    const label = def?.label ?? analysis.page

    lines.push(`### ${label}`)
    lines.push(`**Score:** ${analysis.score_overall}/10`)
    lines.push(`\n${analysis.summary}\n`)

    if (analysis.strengths?.length) {
      lines.push('#### ✅ Fortalezas\n')
      analysis.strengths.forEach(s => lines.push(`- ${s}`))
      lines.push('')
    }

    if (analysis.issues?.length) {
      lines.push('#### Issues\n')
      // Ordenar por prioridad
      const order = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 }
      const sorted = [...analysis.issues].sort((a, b) =>
        (order[a.priority] ?? 9) - (order[b.priority] ?? 9)
      )
      for (const issue of sorted) {
        lines.push(`**${priorityEmoji(issue.priority)} [${issue.priority}] ${issue.title}** · \`${issue.category}\``)
        lines.push(`> ${issue.description}`)
        lines.push(`💡 *${issue.suggestion}*\n`)
      }
    }

    if (analysis.quick_wins?.length) {
      lines.push('#### ⚡ Quick wins\n')
      analysis.quick_wins.forEach(w => lines.push(`- ${w}`))
      lines.push('')
    }

    lines.push('---\n')
  }

  // Consistencia global
  if (consistency) {
    lines.push('## Consistencia global del sistema\n')
    lines.push(`**Score:** ${consistency.score_consistency}/10`)
    lines.push(`\n${consistency.design_system_assessment}\n`)
    lines.push(`**Coherencia de marca:** ${consistency.brand_coherence}\n`)

    if (consistency.inconsistencies?.length) {
      lines.push('### Inconsistencias detectadas\n')
      for (const inc of consistency.inconsistencies) {
        lines.push(`**${priorityEmoji(inc.priority)} [${inc.priority}]** ${inc.description}`)
        if (inc.affected_pages?.length) {
          lines.push(`Afecta: \`${inc.affected_pages.join(', ')}\``)
        }
        lines.push(`💡 ${inc.fix}\n`)
      }
    }
  }

  lines.push('---')
  lines.push(`*Reporte generado automáticamente con Gemini Vision + Puppeteer.*`)
  lines.push(`*Para regenerar: \`npm run design:review\`*`)

  return lines.join('\n')
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    console.error('\n  ✗ GEMINI_API_KEY no está definida.')
    console.error('  Obtén tu clave en https://aistudio.google.com/app/apikey')
    console.error('  Luego ejecuta:\n')
    console.error('    GEMINI_API_KEY=AIza... npm run design:review\n')
    process.exit(1)
  }

  // Filtrar por --page si se especificó
  const pageArg = (() => {
    const i = process.argv.indexOf('--page')
    return i !== -1 ? process.argv[i + 1] : null
  })()

  const pagesToAnalyze = pageArg
    ? ALL_PAGES.filter(p => p.id === pageArg)
    : ALL_PAGES

  if (pagesToAnalyze.length === 0) {
    console.error(`\n  ✗ Página "${pageArg}" no encontrada.`)
    console.error(`  Páginas disponibles: ${ALL_PAGES.map(p => p.id).join(', ')}\n`)
    process.exit(1)
  }

  // Directorios de salida
  const outputDir      = path.join(__dirname, '..', 'design-reviews')
  const screenshotsDir = path.join(outputDir, 'screenshots')
  await fs.mkdir(screenshotsDir, { recursive: true })

  console.log('\n' + '═'.repeat(60))
  console.log('  POS Startup — Design Review con Gemini')
  console.log('═'.repeat(60) + '\n')
  log(`Páginas a analizar: ${pagesToAnalyze.map(p => p.id).join(', ')}`, 'step')
  log(`Base URL: ${BASE_URL}`, 'step')
  hr()

  // ── Puppeteer: capturas de pantalla ───────────────────────────────────────
  console.log('PASO 1 — Capturando pantallas\n')

  const browser = await puppeteer.launch({
    headless:  true,
    // En Windows, Puppeteer usa su propio Chromium descargado
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  })

  let isLoggedIn = false
  const screenshotPaths = {}

  try {
    // Login en una página persistente para mantener cookies/localStorage
    const authPage = await browser.newPage()
    await authPage.setViewport({ width: 1280, height: 800 })

    // Captura de login (antes de hacer login)
    if (pagesToAnalyze.find(p => p.id === 'login')) {
      log('Capturando /login…')
      await authPage.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2', timeout: 30_000 })
      await sleep(600)
      const loginPath = path.join(screenshotsDir, 'login.png')
      await authPage.screenshot({ path: loginPath })
      screenshotPaths['login'] = loginPath
      log('screenshot guardado: login.png', 'success')
    }

    // Login
    const needsAuth = pagesToAnalyze.some(p => p.needAuth)
    if (needsAuth) {
      hr()
      log('Haciendo login automático…', 'step')
      await doLogin(authPage)
      isLoggedIn = true
    }

    await authPage.close()

    // Capturas de páginas autenticadas
    for (const pageConfig of pagesToAnalyze) {
      if (pageConfig.id === 'login') continue // ya la capturamos

      hr()
      log(`Capturando /${pageConfig.id}…`, 'step')

      const page = await browser.newPage()
      await page.setViewport(pageConfig.viewport)

      // Transferir localStorage (token) a la nueva página
      if (isLoggedIn) {
        // Inyectamos el token antes de navegar
        await page.evaluateOnNewDocument((creds) => {
          // Se ejecuta antes de que cargue la página
          // El token se obtiene de una cookie o lo pasamos de otra forma
        }, CREDENTIALS)

        // Navegar primero a la base URL para poder manipular localStorage
        await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 10_000 })

        // Inyectar el token de localStorage de la sesión de auth
        // Como no podemos compartir localStorage entre páginas directamente,
        // hacemos login de nuevo rápido en esta página
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2', timeout: 20_000 })

        const emailInput    = await page.$('input[type="email"]')
        const passwordInput = await page.$('input[type="password"]')
        const slugInput     = await page.$('input[autocomplete="organization"]')
        const submitBtn     = await page.$('button[type="submit"]')

        if (slugInput && emailInput && passwordInput && submitBtn) {
          await slugInput.type(CREDENTIALS.slug)
          await emailInput.type(CREDENTIALS.email)
          await passwordInput.type(CREDENTIALS.password)
          await submitBtn.click()
          await page.waitForFunction(() => !!localStorage.getItem('pos_token'), { timeout: 10_000 })
        }
      }

      // Navegar a la página objetivo
      await page.goto(`${BASE_URL}${pageConfig.path}`, {
        waitUntil: 'networkidle2',
        timeout:   30_000,
      })

      if (pageConfig.waitFor) {
        await page.waitForSelector(pageConfig.waitFor, { timeout: 5_000 }).catch(() => {})
      }

      await sleep(1000)

      const filePath = path.join(screenshotsDir, `${pageConfig.id}.png`)
      await page.screenshot({ path: filePath, fullPage: false })
      screenshotPaths[pageConfig.id] = filePath
      log(`screenshot guardado: ${pageConfig.id}.png`, 'success')

      await page.close()
    }

  } finally {
    await browser.close()
    log('Navegador cerrado', 'success')
  }

  const capturedPages = pagesToAnalyze.filter(p => screenshotPaths[p.id])
  if (capturedPages.length === 0) {
    console.error('\n  ✗ No se pudo capturar ninguna pantalla\n')
    process.exit(1)
  }

  hr()

  // ── Gemini: análisis de diseño ─────────────────────────────────────────────
  console.log('PASO 2 — Analizando con Gemini Vision\n')

  const genAI = new GoogleGenerativeAI(apiKey)
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' })

  const analyses = []

  for (const pageConfig of capturedPages) {
    log(`Analizando "${pageConfig.label}"…`, 'step')
    try {
      const analysis = await analyzeWithGemini(model, screenshotPaths[pageConfig.id], pageConfig)
      analyses.push(analysis)
      log(`Score: ${analysis.score_overall}/10 — ${analysis.issues?.length ?? 0} issues`, 'success')
      // Pausa para no superar rate limits de la API
      await sleep(1500)
    } catch (err) {
      log(`Error analizando ${pageConfig.id}: ${err.message}`, 'error')
    }
  }

  // Análisis de consistencia global (solo si hay más de 1 página)
  let consistency = null
  if (capturedPages.length > 1) {
    hr()
    log('Analizando consistencia global…', 'step')
    try {
      const allPaths = capturedPages.map(p => screenshotPaths[p.id])
      consistency = await analyzeConsistency(model, allPaths)
      if (consistency) {
        log(`Consistencia: ${consistency.score_consistency}/10`, 'success')
      }
    } catch (err) {
      log(`Error en análisis de consistencia: ${err.message}`, 'error')
    }
  }

  hr()

  // ── Reporte Markdown ───────────────────────────────────────────────────────
  console.log('PASO 3 — Generando reporte\n')

  const report     = generateReport(analyses, consistency, ALL_PAGES)
  const reportPath = path.join(outputDir, 'design-review.md')
  await fs.writeFile(reportPath, report, 'utf-8')

  // También guardar el JSON crudo para uso programático
  const jsonPath = path.join(outputDir, 'design-review.json')
  await fs.writeFile(jsonPath, JSON.stringify({ analyses, consistency }, null, 2), 'utf-8')

  log(`Reporte Markdown: design-reviews/design-review.md`, 'success')
  log(`Datos JSON: design-reviews/design-review.json`, 'success')

  hr()
  console.log('═'.repeat(60))
  console.log('  ✓ Design Review completado')
  console.log('═'.repeat(60))
  console.log(`\n  Abre el reporte:\n`)
  console.log(`    design-reviews/design-review.md\n`)

  // Preview rápido en consola
  const scores = analyses.map(a => a.score_overall).filter(Boolean)
  if (scores.length) {
    const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)
    console.log(`  Promedio de calidad: ${avg}/10`)
  }
  const criticals = analyses.flatMap(a => a.issues ?? []).filter(i => i.priority === 'CRITICAL')
  if (criticals.length) {
    console.log(`  Issues CRITICAL: ${criticals.length}`)
    criticals.forEach(c => console.log(`    🔴 ${c.title}`))
  }
  console.log('')
}

main().catch(err => {
  console.error(`\n  ✗ Error fatal: ${err.message}\n`)
  process.exit(1)
})
