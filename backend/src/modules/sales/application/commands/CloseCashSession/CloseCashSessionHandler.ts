import { Result, ok, err, AppError  } from '../../../../../shared/domain/Result'
import { ISaleRepository            } from '../../../domain/repositories/ISaleRepository'
import { CloseCashSessionCommand    } from './CloseCashSessionCommand'

export class CloseCashSessionHandler {
  constructor(private saleRepo: ISaleRepository) {}

  async execute(cmd: CloseCashSessionCommand): Promise<Result<void, AppError>> {

    const session = await this.saleRepo.findSessionById(cmd.sessionId, cmd.tenantId)
    if (!session) {
      return err({ code: 'NOT_FOUND', message: 'Sesión no encontrada' })
    }
    if (session.status !== 'OPEN') {
      return err({ code: 'SESSION_NOT_OPEN', message: 'La sesión ya está cerrada' })
    }

    await this.saleRepo.closeSession(cmd.sessionId, cmd.tenantId, cmd.closingCash)

    return ok(undefined)
  }
}
