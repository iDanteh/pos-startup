import { randomUUID                    } from 'crypto'
import { Pool                          } from 'pg'
import { Result, ok, err, AppError     } from '../../../../../shared/domain/Result'
import { ISaleRepository               } from '../../../domain/repositories/ISaleRepository'
import { IStockRepository              } from '../../../../inventory/domain/repositories/IStockRepository'
import { UnitOfWork                    } from '../../../../../shared/infrastructure/database/UnitOfWork'
import { CreateSaleCommand, SaleItemInput, PaymentInput } from './CreateSaleCommand'
import { SaleItemSnapshot, PaymentSnapshot } from '../../../domain/repositories/ISaleRepository'
import { eventBus                      } from '../../../../../shared/infrastructure/events/EventBus'
import { SaleClosedEvent               } from '../../../domain/events/SaleClosedEvent'

// ── Tipos internos de cálculo ──────────────────────────────────────────────

interface ProductRow {
  id:             string
  name:           string
  price:          number
  cost:           number
  avgCost:        number   // costo promedio ponderado — usado para COGS
  taxRate:        number
  taxIncluded:    boolean
  trackInventory: boolean
  isActive:       boolean
}

interface CalculatedLine {
  item:           SaleItemInput
  product:        ProductRow
  unitPrice:      number
  discountAmount: number
  subtotal:       number   // base imponible (sin IVA)
  taxAmount:      number
  total:          number   // lo que el cliente paga por esta línea
}

// ── Helpers de cálculo ─────────────────────────────────────────────────────

/**
 * round2: redondea a 2 decimales.
 * Por qué no usar toFixed(): devuelve string y acumula errores de conversión.
 * Math.round sobre enteros de centavos es la forma más segura en JS.
 */
function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * Calcula el descuento en monto absoluto.
 * - PERCENTAGE: porcentaje sobre el bruto (ej: 10% de $100 = $10)
 * - FIXED: monto fijo (ej: $5 de descuento)
 * El descuento nunca puede superar el precio bruto.
 */
function calcDiscount(
  gross:         number,
  discountType?: 'PERCENTAGE' | 'FIXED',
  discountValue?: number,
): number {
  if (!discountType || !discountValue || discountValue <= 0) return 0
  const discount = discountType === 'PERCENTAGE'
    ? round2(gross * (discountValue / 100))
    : discountValue
  return Math.min(discount, gross)
}

/**
 * Calcula los montos de una línea de venta.
 *
 * México: la mayoría de precios son tax_included = true.
 *   precio = $11.60 (IVA 16% incluido)
 *   base   = 11.60 / 1.16 = $10.00
 *   iva    = 10.00 × 0.16 = $1.60
 *   total  = $11.60
 *
 * Si tax_included = false:
 *   precio = $10.00 (neto)
 *   base   = $10.00
 *   iva    = 10.00 × 0.16 = $1.60
 *   total  = $11.60
 *
 * El descuento se aplica sobre el precio bruto (antes de separar IVA),
 * lo cual es correcto para facturación fiscal en México.
 */
function calcLine(
  product: ProductRow,
  item:    SaleItemInput,
): CalculatedLine {
  const gross    = round2(product.price * item.quantity)
  const discount = calcDiscount(gross, item.discountType, item.discountValue)
  const netGross = round2(gross - discount)   // precio bruto con descuento

  let subtotal: number
  let taxAmount: number

  if (product.taxIncluded) {
    // Desglosar IVA del precio ya incluido
    subtotal  = round2(netGross / (1 + product.taxRate))
    taxAmount = round2(netGross - subtotal)
  } else {
    subtotal  = netGross
    taxAmount = round2(netGross * product.taxRate)
  }

  return {
    item,
    product,
    unitPrice:      product.price,
    discountAmount: discount,
    subtotal,
    taxAmount,
    total:          round2(subtotal + taxAmount),
  }
}

// ── Handler ────────────────────────────────────────────────────────────────

export class CreateSaleHandler {
  constructor(
    private saleRepo:  ISaleRepository,
    private stockRepo: IStockRepository,
    private pool:      Pool,
  ) {}

  async execute(cmd: CreateSaleCommand): Promise<Result<{ saleId: string }, AppError>> {

    // ── Validaciones previas (fuera de tx, para fallar rápido) ─────────────

    // 1. La sesión debe estar OPEN
    const session = await this.saleRepo.findSessionById(cmd.cashSessionId, cmd.tenantId)
    if (!session) {
      return err({ code: 'NOT_FOUND',         message: 'Sesión de caja no encontrada' })
    }
    if (session.status !== 'OPEN') {
      return err({ code: 'SESSION_NOT_OPEN',  message: 'La sesión de caja no está abierta' })
    }

    // 2. Cargar cada producto con SELECT FOR UPDATE (dentro de tx, ver abajo)
    //    Aquí solo verificamos que la lista no esté vacía
    if (!cmd.items.length) {
      return err({ code: 'VALIDATION_ERROR', message: 'La venta debe tener al menos un ítem' })
    }
    if (!cmd.payments.length) {
      return err({ code: 'VALIDATION_ERROR', message: 'La venta debe tener al menos un pago' })
    }

    // 3. Warehouse default para descuento de stock
    const warehouse = await this.stockRepo.getDefaultWarehouse(cmd.tenantId)

    // ── Transacción ACID ───────────────────────────────────────────────────
    const uow = new UnitOfWork(this.pool)
    try {
      await uow.begin()
      const client = uow.client

      // ── 4. Cargar productos con bloqueo de fila ────────────────────────
      //
      // Por qué SELECT FOR UPDATE aquí:
      //   - Garantiza que el precio que leemos es el precio al momento
      //     exacto de la venta (no el que el frontend vio 30 seg antes).
      //   - Serializa ventas concurrentes del mismo producto para que
      //     el stock se descuente sin race conditions.
      const productIds = cmd.items.map(i => i.productId)
      const { rows: productRows } = await client.query<ProductRow>(
        `SELECT id, name, price::float, cost::float, avg_cost::float AS "avgCost",
                tax_rate::float AS "taxRate",
                tax_included AS "taxIncluded", track_inventory AS "trackInventory",
                is_active AS "isActive"
         FROM products
         WHERE id = ANY($1::uuid[]) AND tenant_id = $2
         FOR UPDATE`,
        [productIds, cmd.tenantId]
      )

      const productMap = new Map(productRows.map(p => [p.id, p]))

      // ── 5. Calcular líneas ────────────────────────────────────────────
      const lines: CalculatedLine[] = []
      for (const item of cmd.items) {
        const product = productMap.get(item.productId)
        if (!product) {
          await uow.rollback()
          return err({ code: 'PRODUCT_NOT_FOUND', message: `Producto ${item.productId} no encontrado` })
        }
        if (!product.isActive) {
          await uow.rollback()
          return err({ code: 'PRODUCT_INACTIVE', message: `Producto "${product.name}" está inactivo` })
        }
        if (item.quantity <= 0) {
          await uow.rollback()
          return err({ code: 'VALIDATION_ERROR', message: `Cantidad inválida para "${product.name}"` })
        }
        lines.push(calcLine(product, item))
      }

      // ── 6. Totales de la venta ─────────────────────────────────────────
      const saleSubtotal = round2(lines.reduce((s, l) => s + l.subtotal,       0))
      const saleTax      = round2(lines.reduce((s, l) => s + l.taxAmount,      0))
      const saleDiscount = round2(lines.reduce((s, l) => s + l.discountAmount, 0))
      const saleTotal    = round2(lines.reduce((s, l) => s + l.total,          0))

      // ── 7. Validar pagos ───────────────────────────────────────────────
      //
      // Tolerancia de $0.01 para cubrir redondeos de floating point.
      // En un POS real, el cajero no puede "quedarse debiendo" aunque sea $0.005.
      const totalPaid = round2(cmd.payments.reduce((s, p) => s + p.amount, 0))
      if (totalPaid < saleTotal - 0.01) {
        await uow.rollback()
        return err({
          code:    'INSUFFICIENT_PAYMENT',
          message: `El pago (${totalPaid}) es menor al total (${saleTotal})`,
        })
      }

      // ── 8. Persistir venta ─────────────────────────────────────────────
      const saleId = randomUUID()
      const now    = new Date()

      await this.saleRepo.saveSale({
        id:             saleId,
        tenantId:       cmd.tenantId,
        cashSessionId:  cmd.cashSessionId,
        terminalId:     session.terminalId,
        userId:         cmd.userId,
        status:         'CLOSED',
        channel:        'POS',
        subtotal:       saleSubtotal,
        taxAmount:      saleTax,
        discountAmount: saleDiscount,
        total:          saleTotal,
        notes:          cmd.notes ?? null,
        createdAt:      now,
        closedAt:       now,
      }, client)

      // ── 9. Persistir ítems ─────────────────────────────────────────────
      const itemSnapshots: SaleItemSnapshot[] = lines.map(l => ({
        id:             randomUUID(),
        saleId,
        productId:      l.product.id,
        unitPrice:      l.unitPrice,
        unitCost:       l.product.avgCost,   // snapshot del costo promedio
        quantity:       l.item.quantity,
        taxRate:        l.product.taxRate,
        taxIncluded:    l.product.taxIncluded,
        discountAmount: l.discountAmount,
        subtotal:       l.subtotal,
        taxAmount:      l.taxAmount,
        total:          l.total,
        notes:          l.item.notes ?? null,
      }))
      await this.saleRepo.saveItems(itemSnapshots, client)

      // ── 10. Persistir pagos ────────────────────────────────────────────
      const paymentSnapshots: PaymentSnapshot[] = cmd.payments.map(p => {
        const cashChange = p.method === 'CASH' && p.cashTendered != null
          ? round2(p.cashTendered - saleTotal)
          : null
        return {
          id:           randomUUID(),
          saleId,
          method:       p.method,
          amount:       p.amount,
          reference:    p.reference    ?? null,
          cashTendered: p.cashTendered ?? null,
          cashChange,
          processedAt:  now,
        }
      })
      await this.saleRepo.savePayments(paymentSnapshots, client)

      // ── 11. Descontar stock ────────────────────────────────────────────
      //
      // Se ejecuta dentro de la misma transacción.
      // Si el stock no cubre, el ROLLBACK deshace también la venta,
      // garantizando que nunca quede una venta sin el movimiento de stock.
      if (warehouse) {
        for (const line of lines) {
          if (!line.product.trackInventory) continue

          const level   = await this.stockRepo.getLevel(line.product.id, warehouse.id, cmd.tenantId)
          const current = level?.quantity ?? 0
          const after   = round2(current - line.item.quantity)

          await this.stockRepo.adjust(
            {
              tenantId:     cmd.tenantId,
              productId:    line.product.id,
              warehouseId:  warehouse.id,
              type:         'SALE',
              newQuantity:  after,
              referenceType: 'SALE',
              referenceId:  saleId,
              createdBy:    cmd.userId,
            },
            client,
          )
        }
      }

      await uow.commit()

      // COGS = suma del costo promedio × cantidad de cada línea
      const cogsTotal = round2(lines.reduce((s, l) => s + l.product.avgCost * l.item.quantity, 0))

      // Emitir domain event — fire-and-forget: el asiento contable es secundario;
      // no queremos que un fallo contable reviente una venta ya confirmada en DB.
      eventBus.publish([new SaleClosedEvent(cmd.tenantId, {
        saleId,
        userId:    cmd.userId,
        subtotal:  saleSubtotal,
        taxAmount: saleTax,
        total:     saleTotal,
        cogsTotal,
        payments:  cmd.payments.map(p => ({ method: p.method, amount: p.amount })),
      })]).catch(e => console.error('[CreateSaleHandler] eventBus.publish failed:', e))

      return ok({ saleId })

    } catch (error) {
      await uow.rollback()
      console.error('[CreateSaleHandler]', error)
      return err({ code: 'SALE_CREATION_FAILED', message: 'Error al procesar la venta' })
    }
  }
}
