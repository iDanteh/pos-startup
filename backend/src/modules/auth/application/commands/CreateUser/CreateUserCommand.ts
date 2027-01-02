export interface CreateUserCommand {
  tenantId: string
  createdBy: string
  name: string
  email: string
  password: string
  roleId: string
}
