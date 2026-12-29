import { BusinessType } from '../../../domain/entities/Tenant'

export interface RegisterTenantCommand {
  tenantName:   string
  slug:         string
  businessType: BusinessType
  ownerName:    string
  ownerEmail:   string
  ownerPassword: string
}
