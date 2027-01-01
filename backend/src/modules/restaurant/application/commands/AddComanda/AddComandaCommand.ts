export interface AddComandaCommand {
  tenantId: string
  orderId:  string
  items: {
    productId: string
    quantity:  number
    modifiers?: { name: string; priceAdjustment: number }[]
    notes?:     string
  }[]
}
