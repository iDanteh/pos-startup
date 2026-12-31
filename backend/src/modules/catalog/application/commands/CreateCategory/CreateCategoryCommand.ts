export interface CreateCategoryCommand {
  tenantId:   string
  name:       string
  parentId?:  string
  sortOrder?: number
}
