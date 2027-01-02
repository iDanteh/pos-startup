export interface UpdateUserCommand {
  id: string
  tenantId: string
  name?: string
  isActive?: boolean
  roleId?: string
}
