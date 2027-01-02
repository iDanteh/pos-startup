import { randomUUID } from 'crypto'
import { Pool } from 'pg'
import { SaleClosedEvent } from '../../../sales/domain/events/SaleClosedEvent'
import { SaleVoidedEvent } from '../../../sales/domain/events/SaleVoidedEvent'
import { AccountingRepository } from '../../infrastructure/repositories/AccountingRepository'
import { JournalEntryRecord, JournalLinRecord } from '../../domain/repositories/IJournalRepository'

/**
 * SaleClosedAccountingHandler
 *
 * Suscriptor del EventBus que genera asientos contables automáticos.
 *
 * Partida doble en una venta:
 *   DÉBITO  → Caja (1100) o Bancos (1200) — el dinero que entra
 *   CRÉDITO → Ingresos por ventas (4100)  — la base imponible
 *   CRÉDITO → IVA trasladado (2100)       — el IVA que le pertenece al SAT
 *
 * Invariante: suma(débitos) = suma(créditos) = total de la venta
 *
 * Por qué no usamos UnitOfWork aquí: el handler corre DESPUÉS del commit de la
 * venta. Si el asiento falla, la venta ya está confirmada y no debemos revertirla.
 * El error queda loggeado para reconciliación manual (MVP). En producción se
 * usaría outbox pattern para garantizar exactly-once.
 */
export class SaleClosedAccountingHandler {
  private repo: AccountingRepository

  constructor(pool: Pool) {
    this.repo = new AccountingRepository(pool)
  }

  // ── Handler: sale.closed ────────────────────────────────────────────────

  async onSaleClosed(event: SaleClosedEvent): Promise<void> {
    const { tenantId, payload } = event

    // Resolver cuentas del tenant — si no existen aún (tenant pre-migración),
    // no creamos el asiento para no lanzar un FK error.
    const [caja, bancos, ingresos, iva, cogs, inventario] = await Promise.all([
      this.repo.findByCode('1100', tenantId),
      this.repo.findByCode('1200', tenantId),
      this.repo.findByCode('4100', tenantId),
      this.repo.findByCode('2100', tenantId),
      this.repo.findByCode('5100', tenantId),
      this.repo.findByCode('1300', tenantId),
    ])

    if (!ingresos || !iva) {
      console.warn(`[Accounting] Cuentas base no encontradas para tenant ${tenantId} — omitiendo asiento`)
      return
    }

    const lines: JournalLinRecord[] = []
    const entryId = randomUUID()

    // Línea(s) de débito — una por método de pago
    for (const payment of payload.payments) {
      const isCash = payment.method === 'CASH'
      const account = isCash ? (caja ?? bancos) : bancos

      if (!account) {
        console.warn(`[Accounting] Cuenta de cobro no encontrada para método ${payment.method}`)
        continue
      }

      lines.push({
        id:             randomUUID(),
        journalEntryId: entryId,
        tenantId,
        accountId: account.id,
        debit:     payment.amount,
        credit:    0,
        description: `${payment.method} · Venta ${payload.saleId.slice(0, 8)}`,
      })
    }

    // Línea de crédito → Ingresos (base imponible)
    lines.push({
      id:             randomUUID(),
      journalEntryId: entryId,
      tenantId,
      accountId: ingresos.id,
      debit:     0,
      credit:    payload.subtotal,
      description: `Ingreso venta ${payload.saleId.slice(0, 8)}`,
    })

    // Línea de crédito → IVA trasladado
    if (payload.taxAmount > 0) {
      lines.push({
        id:             randomUUID(),
        journalEntryId: entryId,
        tenantId,
        accountId: iva.id,
        debit:     0,
        credit:    payload.taxAmount,
        description: `IVA venta ${payload.saleId.slice(0, 8)}`,
      })
    }

    // COGS: DÉBITO 5100 Costo de ventas / CRÉDITO 1300 Inventario
    if (payload.cogsTotal > 0 && cogs && inventario) {
      lines.push({
        id:             randomUUID(),
        journalEntryId: entryId,
        tenantId,
        accountId: cogs.id,
        debit:     payload.cogsTotal,
        credit:    0,
        description: `Costo de venta ${payload.saleId.slice(0, 8)}`,
      })
      lines.push({
        id:             randomUUID(),
        journalEntryId: entryId,
        tenantId,
        accountId: inventario.id,
        debit:     0,
        credit:    payload.cogsTotal,
        description: `Salida de inventario ${payload.saleId.slice(0, 8)}`,
      })
    }

    if (lines.length === 0) return

    const entry: JournalEntryRecord = {
      id:            entryId,
      tenantId,
      description:   `Venta POS ${payload.saleId.slice(0, 8)}`,
      referenceType: 'SALE',
      referenceId:   payload.saleId,
      createdBy:     payload.userId,
      createdAt:     new Date(),
      lines,
    }

    await this.repo.save(entry)
  }

  // ── Handler: sale.voided ────────────────────────────────────────────────

  async onSaleVoided(event: SaleVoidedEvent): Promise<void> {
    const { tenantId, payload } = event

    const [caja, bancos, ingresos, iva, cogsAcc, inventario] = await Promise.all([
      this.repo.findByCode('1100', tenantId),
      this.repo.findByCode('1200', tenantId),
      this.repo.findByCode('4100', tenantId),
      this.repo.findByCode('2100', tenantId),
      this.repo.findByCode('5100', tenantId),
      this.repo.findByCode('1300', tenantId),
    ])

    if (!ingresos || !iva || (!caja && !bancos)) {
      console.warn(`[Accounting] Cuentas base no encontradas para tenant ${tenantId} — omitiendo reversión`)
      return
    }

    const cajaOrBancos = caja ?? bancos!
    const entryId = randomUUID()
    const lines: JournalLinRecord[] = []

    // Reversa: débito a Ingresos y a IVA, crédito a Caja/Bancos
    lines.push({
      id:             randomUUID(),
      journalEntryId: entryId,
      tenantId,
      accountId: ingresos.id,
      debit:     payload.subtotal,
      credit:    0,
      description: `Reversión ingreso venta ${payload.saleId.slice(0, 8)}`,
    })

    if (payload.taxAmount > 0) {
      lines.push({
        id:             randomUUID(),
        journalEntryId: entryId,
        tenantId,
        accountId: iva.id,
        debit:     payload.taxAmount,
        credit:    0,
        description: `Reversión IVA venta ${payload.saleId.slice(0, 8)}`,
      })
    }

    lines.push({
      id:             randomUUID(),
      journalEntryId: entryId,
      tenantId,
      accountId: cajaOrBancos.id,
      debit:     0,
      credit:    payload.total,
      description: `Anulación venta ${payload.saleId.slice(0, 8)}`,
    })

    // Reversa COGS: CRÉDITO 5100 / DÉBITO 1300
    if (payload.cogsTotal > 0 && cogsAcc && inventario) {
      lines.push({
        id:             randomUUID(),
        journalEntryId: entryId,
        tenantId,
        accountId: cogsAcc.id,
        debit:     0,
        credit:    payload.cogsTotal,
        description: `Reversión costo de venta ${payload.saleId.slice(0, 8)}`,
      })
      lines.push({
        id:             randomUUID(),
        journalEntryId: entryId,
        tenantId,
        accountId: inventario.id,
        debit:     payload.cogsTotal,
        credit:    0,
        description: `Retorno a inventario ${payload.saleId.slice(0, 8)}`,
      })
    }

    const entry: JournalEntryRecord = {
      id:            entryId,
      tenantId,
      description:   `Anulación venta ${payload.saleId.slice(0, 8)}`,
      referenceType: 'SALE',
      referenceId:   payload.saleId,
      createdBy:     payload.userId,
      createdAt:     new Date(),
      lines,
    }

    await this.repo.save(entry)
  }
}
