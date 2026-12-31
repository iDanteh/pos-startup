import { pool } from './connection'
import { SCHEMA_SQL } from './schema'

/**
 * Ejecuta el schema SQL completo contra la base de datos.
 *
 * Por qué se llama en cada arranque:
 *   - Todo el SQL usa CREATE TABLE/INDEX IF NOT EXISTS → es 100% idempotente.
 *   - En desarrollo elimina la fricción de tener que correr scripts manuales.
 *   - El costo en producción es mínimo (~50ms sobre tablas ya existentes).
 *   - Cuando el proyecto crezca y necesite ALTER TABLE versionados, se migra
 *     a node-pg-migrate o Atlas; hasta entonces esto es suficiente.
 */
export async function runMigrations(): Promise<void> {
  const client = await pool.connect()
  try {
    await client.query(SCHEMA_SQL)
  } finally {
    client.release()
  }
}
