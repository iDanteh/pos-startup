export interface OpenTableCommand {
  tenantId:   string
  tableId:    string
  waiterId:   string
  guestCount: number
  notes?:     string
}
