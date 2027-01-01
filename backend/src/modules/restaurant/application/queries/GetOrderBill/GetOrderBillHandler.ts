import { Pool } from 'pg'

export interface BillItem {
  productId:   string
  productName: string
  quantity:    number
  unitPrice:   number
  subtotal:    number
  taxAmount:   number
  total:       number
}

export interface OrderBill {
  orderId:    string
  tableNumber: string | null
  guestCount: number
  openedAt:   string
  items:      BillItem[]
  subtotal:   number
  taxAmount:  number
  total:      number
}

export class GetOrderBillHandler {
  constructor(private pool: Pool) {}

  async execute(orderId: string, tenantId: string): Promise<OrderBill | null> {
    // 1. Obtener cabecera de la orden
    const { rows: orderRows } = await this.pool.query(
      `SELECT o.id, o.guest_count, o.opened_at,
              rt.number::text AS table_number
       FROM orders o
       LEFT JOIN restaurant_tables rt ON rt.id = o.table_id
       WHERE o.id = $1 AND o.tenant_id = $2`,
      [orderId, tenantId]
    )
    if (!orderRows.length) return null
    const order = orderRows[0]

    // 2. Agregar ítems de todas las comandas no canceladas
    // Precio y tasa vienen de products (fuente de verdad del precio)
    const { rows: itemRows } = await this.pool.query(
      `SELECT
         p.id          AS product_id,
         p.name        AS product_name,
         p.price::float        AS unit_price,
         p.tax_rate::float     AS tax_rate,
         p.tax_included,
         SUM(ci.quantity)::int AS quantity
       FROM comanda_items ci
       JOIN comandas c    ON c.id = ci.comanda_id
       JOIN products p    ON p.id = ci.product_id
       WHERE c.order_id = $1
         AND c.tenant_id = $2
         AND ci.status != 'CANCELLED'
       GROUP BY p.id, p.name, p.price, p.tax_rate, p.tax_included
       ORDER BY p.name ASC`,
      [orderId, tenantId]
    )

    const items: BillItem[] = itemRows.map(r => {
      const qty      = r.quantity    as number
      const price    = r.unit_price  as number
      const taxRate  = r.tax_rate    as number
      const included = r.tax_included as boolean

      // IVA incluido en precio (México: precio con IVA)
      const lineTotal  = price * qty
      const taxAmount  = included
        ? lineTotal - lineTotal / (1 + taxRate)
        : lineTotal * taxRate
      const subtotal   = lineTotal - taxAmount

      return {
        productId:   r.product_id   as string,
        productName: r.product_name as string,
        quantity:    qty,
        unitPrice:   price,
        subtotal:    Math.round(subtotal   * 100) / 100,
        taxAmount:   Math.round(taxAmount  * 100) / 100,
        total:       Math.round(lineTotal  * 100) / 100,
      }
    })

    const subtotal  = items.reduce((s, i) => s + i.subtotal,  0)
    const taxAmount = items.reduce((s, i) => s + i.taxAmount, 0)
    const total     = items.reduce((s, i) => s + i.total,     0)

    return {
      orderId:     order.id           as string,
      tableNumber: order.table_number as string | null,
      guestCount:  order.guest_count  as number,
      openedAt:    (order.opened_at   as Date).toISOString(),
      items,
      subtotal:    Math.round(subtotal  * 100) / 100,
      taxAmount:   Math.round(taxAmount * 100) / 100,
      total:       Math.round(total     * 100) / 100,
    }
  }
}
