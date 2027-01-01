import { Pool            } from 'pg'
import { SaleResponseDto } from '../../dtos/SaleDtos'

export class GetSaleHandler {
  constructor(private pool: Pool) {}

  async execute(saleId: string, tenantId: string): Promise<SaleResponseDto | null> {

    // Cabecera de la venta con nombre del cajero
    const { rows: saleRows } = await this.pool.query(
      `SELECT s.id, s.status, s.cash_session_id, s.terminal_id,
              s.subtotal::float, s.tax_amount::float,
              s.discount_amount::float, s.total::float,
              s.notes, s.created_at, s.closed_at,
              u.name AS cashier_name
       FROM sales s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 AND s.tenant_id = $2`,
      [saleId, tenantId]
    )
    if (!saleRows.length) return null
    const sale = saleRows[0]

    // Ítems con nombre del producto (JOIN)
    const { rows: itemRows } = await this.pool.query(
      `SELECT si.product_id, p.name AS product_name,
              si.quantity::float, si.unit_price::float,
              si.discount_amount::float, si.subtotal::float,
              si.tax_amount::float, si.total::float
       FROM sale_items si
       JOIN products p ON p.id = si.product_id
       WHERE si.sale_id = $1
       ORDER BY p.name ASC`,
      [saleId]
    )

    // Pagos
    const { rows: payRows } = await this.pool.query(
      `SELECT method, amount::float, cash_change::float
       FROM payments
       WHERE sale_id = $1
       ORDER BY processed_at ASC`,
      [saleId]
    )

    return {
      id:             sale.id,
      status:         sale.status,
      cashSessionId:  sale.cash_session_id,
      terminalId:     sale.terminal_id,
      subtotal:       sale.subtotal,
      taxAmount:      sale.tax_amount,
      discountAmount: sale.discount_amount,
      total:          sale.total,
      cashierName:    sale.cashier_name,
      notes:          sale.notes ?? null,
      items: itemRows.map(r => ({
        productId:      r.product_id,
        productName:    r.product_name,
        quantity:       r.quantity,
        unitPrice:      r.unit_price,
        discountAmount: r.discount_amount,
        subtotal:       r.subtotal,
        taxAmount:      r.tax_amount,
        total:          r.total,
      })),
      payments: payRows.map(r => ({
        method:     r.method,
        amount:     r.amount,
        cashChange: r.cash_change ?? null,
      })),
      createdAt: sale.created_at,
      closedAt:  sale.closed_at ?? null,
    }
  }
}
