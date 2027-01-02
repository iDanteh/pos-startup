import 'dotenv/config'   // carga .env → process.env antes de cualquier validación
                         // en producción: .env no existe → no-op; las vars vienen de Docker/OS
import { z } from 'zod'

// Zod valida las variables de entorno al arrancar.
// Si falta una variable crítica, la app no arranca y el error es claro.

const envSchema = z.object({
  NODE_ENV:     z.enum(['development', 'production', 'test']).default('development'),
  PORT:         z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL es requerida'),
  JWT_SECRET:   z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  BCRYPT_ROUNDS: z.coerce.number().default(12),
  ADMIN_SECRET: z.string().min(16, 'ADMIN_SECRET debe tener al menos 16 caracteres').default('super-secret-admin-key-change-in-prod'),
})

// parse() lanza si algo falla — intencional en startup
const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('❌ Variables de entorno inválidas:')
  parsed.error.issues.forEach(issue => {
    console.error(`   ${issue.path.join('.')}: ${issue.message}`)
  })
  process.exit(1)
}

export const env = parsed.data
export type Env  = typeof env
