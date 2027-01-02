import { FastifyRequest, FastifyReply } from 'fastify'
import { Pool } from 'pg'
import { AccountingRepository } from '../infrastructure/repositories/AccountingRepository'
import { IncomeStatementDto } from '../application/dtos/AccountingDtos'

interface PeriodQuery {
  from: string  // ISO date string, e.g. "2024-01-01"
  to:   string
}

interface JournalQuery extends PeriodQuery {
  page?:  string
  limit?: string
}

/**
 * AccountingController
 *
 * Expone endpoints de lectura para el MVP:
 *   GET /accounting/summary  → Estado de resultados del periodo
 *   GET /accounting/journal  → Libro diario paginado
 *   GET /accounting/accounts → Catálogo de cuentas
 *
 * La escritura la maneja automáticamente el EventBus — no hay POST aquí en el MVP.
 */
export class AccountingController {
  private repo: AccountingRepository

  constructor(private pool: Pool) {
    this.repo = new AccountingRepository(pool)
  }

  /**
   * GET /accounting/summary?from=YYYY-MM-DD&to=YYYY-MM-DD
   *
   * Agrega las líneas del diario por tipo de cuenta para el período.
   * Ingresos = sum(credit - debit) de cuentas REVENUE
   * Gastos   = sum(debit - credit) de cuentas EXPENSE
   */
  async getSummary(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = (req.user as { tenantId: string }).tenantId
    const { from, to } = req.query as PeriodQuery

    if (!from || !to) {
      return reply.status(400).send({
        error: { code: 'VALIDATION_ERROR', message: 'from y to son requeridos' },
      })
    }

    const { rows } = await this.pool.query(
      `SELECT a.code, a.name, a.type,
              COALESCE(SUM(jl.credit - jl.debit), 0)::float AS balance
       FROM accounts a
       LEFT JOIN journal_lines jl ON jl.account_id = a.id
       LEFT JOIN journal_entries je ON je.id = jl.journal_entry_id
                                   AND je.created_at >= $2::timestamptz
                                   AND je.created_at <  ($3::date + INTERVAL '1 day')::timestamptz
       WHERE a.tenant_id = $1 AND a.is_active = TRUE
       GROUP BY a.id, a.code, a.name, a.type
       ORDER BY a.code`,
      [tenantId, from, to],
    )

    const revenue  = rows.filter((r: any) => r.type === 'REVENUE')
    const expenses = rows.filter((r: any) => r.type === 'EXPENSE')

    const r2 = (n: number) => Math.round(n * 100) / 100
    const totalRevenue  = r2(revenue.reduce( (s: number, r: any) => s + r.balance, 0))
    const totalExpenses = r2(expenses.reduce((s: number, r: any) => s + r.balance, 0))

    const dto: IncomeStatementDto = {
      revenue: {
        total:    totalRevenue,
        accounts: revenue.map((r: any) => ({ code: r.code, name: r.name, balance: r2(r.balance) })),
      },
      expenses: {
        total:    totalExpenses,
        accounts: expenses.map((r: any) => ({ code: r.code, name: r.name, balance: r2(r.balance) })),
      },
      netIncome:   r2(totalRevenue - totalExpenses),
      periodStart: from,
      periodEnd:   to,
    }

    return reply.send(dto)
  }

  /**
   * GET /accounting/journal?from=&to=&page=1&limit=50
   *
   * Lista asientos con sus líneas, filtrado por período y paginado.
   */
  async getJournal(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = (req.user as { tenantId: string }).tenantId
    const { from, to, page = '1', limit = '50' } = req.query as JournalQuery

    if (!from || !to) {
      return reply.status(400).send({
        error: { code: 'VALIDATION_ERROR', message: 'from y to son requeridos' },
      })
    }

    const pageNum  = Math.max(1, parseInt(page,  10) || 1)
    const limitNum = Math.min(100, parseInt(limit, 10) || 50)
    const offset   = (pageNum - 1) * limitNum

    const { rows: entries } = await this.pool.query(
      `SELECT je.id, je.description,
              je.reference_type AS "referenceType",
              je.reference_id   AS "referenceId",
              je.created_at     AS "createdAt"
       FROM journal_entries je
       WHERE je.tenant_id = $1
         AND je.created_at >= $2::timestamptz
         AND je.created_at <  ($3::date + INTERVAL '1 day')::timestamptz
       ORDER BY je.created_at DESC
       LIMIT $4 OFFSET $5`,
      [tenantId, from, to, limitNum, offset],
    )

    const { rows: [{ count }] } = await this.pool.query(
      `SELECT COUNT(*)::int AS count
       FROM journal_entries
       WHERE tenant_id = $1
         AND created_at >= $2::timestamptz
         AND created_at <  ($3::date + INTERVAL '1 day')::timestamptz`,
      [tenantId, from, to],
    )

    const ids = entries.map((e: any) => e.id)
    const linesMap: Record<string, any[]> = {}

    if (ids.length > 0) {
      const { rows: lines } = await this.pool.query(
        `SELECT jl.journal_entry_id AS "entryId",
                a.code, a.name,
                jl.debit::float, jl.credit::float, jl.description
         FROM journal_lines jl
         JOIN accounts a ON a.id = jl.account_id
         WHERE jl.journal_entry_id = ANY($1::uuid[])
         ORDER BY jl.debit DESC, jl.credit DESC`,
        [ids],
      )
      for (const line of lines) {
        if (!linesMap[line.entryId]) linesMap[line.entryId] = []
        linesMap[line.entryId].push(line)
      }
    }

    return reply.send({
      items: entries.map((e: any) => ({ ...e, lines: linesMap[e.id] ?? [] })),
      total: count,
      page:  pageNum,
      limit: limitNum,
    })
  }

  /**
   * GET /accounting/accounts
   *
   * Catálogo de cuentas del tenant.
   */
  async getAccounts(req: FastifyRequest, reply: FastifyReply) {
    const tenantId = (req.user as { tenantId: string }).tenantId
    const accounts = await this.repo.findAll(tenantId)
    return reply.send({ items: accounts })
  }
}
