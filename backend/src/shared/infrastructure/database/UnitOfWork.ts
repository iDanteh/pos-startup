import { Pool, PoolClient } from 'pg'

// Unit of Work: envuelve múltiples operaciones de repositorio
// en una única transacción PostgreSQL (ACID).
//
// Uso:
//   await uow.begin()
//   try {
//     await repoA.save(entityA, uow.client)
//     await repoB.save(entityB, uow.client)
//     await uow.commit()
//   } catch {
//     await uow.rollback()
//   }

export class UnitOfWork {
  private _client: PoolClient | null = null

  constructor(private pool: Pool) {}

  async begin(): Promise<void> {
    this._client = await this.pool.connect()
    await this._client.query('BEGIN')
  }

  async commit(): Promise<void> {
    if (!this._client) throw new Error('[UnitOfWork] No active transaction')
    await this._client.query('COMMIT')
    this._client.release()
    this._client = null
  }

  async rollback(): Promise<void> {
    if (!this._client) return
    try {
      await this._client.query('ROLLBACK')
    } finally {
      this._client.release()
      this._client = null
    }
  }

  // Los repositorios reciben este client para operar dentro de la transacción
  get client(): PoolClient {
    if (!this._client) throw new Error('[UnitOfWork] Transaction not started. Call begin() first.')
    return this._client
  }

  get isActive(): boolean {
    return this._client !== null
  }
}
