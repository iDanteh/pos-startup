import { Tenant } from '../entities/Tenant'

export interface ITenantRepository {
  findById(id: string): Promise<Tenant | null>
  findBySlug(slug: string): Promise<Tenant | null>
  save(tenant: Tenant): Promise<void>
}
