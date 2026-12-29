import { Pool } from 'pg'
import { env  } from '../../../config/env'

// Pool compartido — máximo 20 conexiones simultáneas.
// pg maneja el pooling automáticamente.
export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max:              20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
})

pool.on('error', (err) => {
  console.error('[DB] Unexpected error on idle client:', err)
})
