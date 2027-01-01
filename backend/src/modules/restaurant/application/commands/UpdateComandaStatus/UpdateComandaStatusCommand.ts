import { ComandaRecord } from '../../../domain/repositories/ITableRepository'

export interface UpdateComandaStatusCommand {
  tenantId:  string
  comandaId: string
  status:    ComandaRecord['status']
}
