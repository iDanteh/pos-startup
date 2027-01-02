import { randomUUID } from 'crypto'
import { Pool, PoolClient } from 'pg'
import {
  JournalEntryRecord,
  JournalLinRecord,
  AccountRecord,
} from '../../domain/repositories/IJournalRepository'

/**
 * AccountingRepository
 *
 * Combina IJournalRepository + IAccountRepository en una sola clase porque
 * ambas trabajan sobre las mismas tablas. No declaramos `implements` porque
 * ambas interfaces tienen un método `save` con firmas distintas, lo que crea
 * un conflicto de tipos en TS. La clase cumple los contratos estructuralmente.
 */
export class AccountingRepository {
  constructor(private pool: Pool) {}

  // ── IJournalRepository ──────────────────────────────────────────────────

  async save(entry: JournalEntryRecord, client?: PoolClient): Promise<void> {
    const c = client ?? this.pool

    await c.query(
      `INSERT INTO journal_entries (id, tenant_id, description, reference_type, reference_id, created_by, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [entry.id, entry.tenantId, entry.description, entry.referenceType,
       entry.referenceId, entry.createdBy, entry.createdAt],
    )

    for (const line of entry.lines) {
      await c.query(
        `INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit, description)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [line.id, entry.id, line.accountId, line.debit, line.credit, line.description ?? null],
      )
    }
  }

  async findByReference(
    referenceType: string,
    referenceId:   string,
    tenantId:      string,
  ): Promise<JournalEntryRecord[]> {
    const { rows } = await this.pool.query(
      `SELECT je.id, je.tenant_id AS "tenantId", je.description,
              je.reference_type AS "referenceType", je.reference_id AS "referenceId",
              je.created_by AS "createdBy", je.created_at AS "createdAt"
       FROM journal_entries je
       WHERE je.tenant_id = $1 AND je.reference_type = $2 AND je.reference_id = $3::uuid
       ORDER BY je.created_at`,
      [tenantId, referenceType, referenceId],
    )

    const entries: JournalEntryRecord[] = []
    for (const row of rows) {
      const lines = await this.findLinesByEntry(row.id)
      entries.push({ ...row, lines })
    }
    return entries
  }

  private async findLinesByEntry(entryId: string): Promise<JournalLinRecord[]> {
    const { rows } = await this.pool.query(
      `SELECT jl.id, jl.journal_entry_id AS "journalEntryId",
              je.tenant_id AS "tenantId",
              jl.account_id AS "accountId",
              jl.debit::float, jl.credit::float, jl.description
       FROM journal_lines jl
       JOIN journal_entries je ON je.id = jl.journal_entry_id
       WHERE jl.journal_entry_id = $1`,
      [entryId],
    )
    return rows
  }

  // ── IAccountRepository ─────────────────────────────────────────────────

  async findAll(tenantId: string): Promise<AccountRecord[]> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id AS "tenantId", parent_id AS "parentId",
              code, name, type, is_system AS "isSystem", is_active AS "isActive"
       FROM accounts
       WHERE tenant_id = $1 AND is_active = TRUE
       ORDER BY code`,
      [tenantId],
    )
    return rows
  }

  async findByCode(code: string, tenantId: string): Promise<AccountRecord | null> {
    const { rows } = await this.pool.query(
      `SELECT id, tenant_id AS "tenantId", parent_id AS "parentId",
              code, name, type, is_system AS "isSystem", is_active AS "isActive"
       FROM accounts
       WHERE tenant_id = $1 AND code = $2`,
      [tenantId, code],
    )
    return rows[0] ?? null
  }

  async saveAccount(account: AccountRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO accounts (id, tenant_id, parent_id, code, name, type, is_system, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (tenant_id, code) DO NOTHING`,
      [account.id, account.tenantId, account.parentId ?? null,
       account.code, account.name, account.type, account.isSystem, account.isActive],
    )
  }

  // ── Utilidad para bootstrap ─────────────────────────────────────────────

  /**
   * Crea el catálogo mínimo de cuentas para un tenant recién creado.
   * Usa ON CONFLICT DO NOTHING → idempotente, seguro llamarlo en cualquier momento.
   * Se invoca dentro de la misma transacción ACID de RegisterTenantHandler.
   */
  async ensureDefaultAccounts(tenantId: string, client: PoolClient): Promise<void> {
    const defaults: Omit<AccountRecord, 'tenantId'>[] = [
      // ACTIVOS
      { id: randomUUID(), parentId: null, code: '1100', name: 'Caja',              type: 'ASSET',   isSystem: true, isActive: true },
      { id: randomUUID(), parentId: null, code: '1200', name: 'Bancos',            type: 'ASSET',   isSystem: true, isActive: true },
      { id: randomUUID(), parentId: null, code: '1300', name: 'Inventario',        type: 'ASSET',   isSystem: true, isActive: true },
      // PASIVOS
      { id: randomUUID(), parentId: null, code: '2100', name: 'IVA trasladado',    type: 'LIABILITY', isSystem: true, isActive: true },
      // INGRESOS
      { id: randomUUID(), parentId: null, code: '4100', name: 'Ingresos por ventas', type: 'REVENUE', isSystem: true, isActive: true },
      // COSTOS
      { id: randomUUID(), parentId: null, code: '5100', name: 'Costo de ventas',   type: 'EXPENSE', isSystem: true, isActive: true },
    ]

    for (const acc of defaults) {
      await client.query(
        `INSERT INTO accounts (id, tenant_id, parent_id, code, name, type, is_system, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (tenant_id, code) DO NOTHING`,
        [acc.id, tenantId, acc.parentId, acc.code, acc.name, acc.type, acc.isSystem, acc.isActive],
      )
    }
  }
}
