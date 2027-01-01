import { randomUUID                    } from 'crypto'
import { Result, ok, err, AppError     } from '../../../../../shared/domain/Result'
import { ISaleRepository               } from '../../../domain/repositories/ISaleRepository'
import { OpenCashSessionCommand        } from './OpenCashSessionCommand'

export class OpenCashSessionHandler {
  constructor(private saleRepo: ISaleRepository) {}

  async execute(cmd: OpenCashSessionCommand): Promise<Result<{ sessionId: string }, AppError>> {

    // Evitar doble apertura: un terminal solo puede tener una sesión OPEN
    const existing = await this.saleRepo.findOpenSession(cmd.tenantId, cmd.terminalId)
    if (existing) {
      return err({
        code:    'SESSION_ALREADY_OPEN',
        message: `La terminal "${cmd.terminalId}" ya tiene una sesión abierta (id: ${existing.id})`,
      })
    }

    const sessionId = randomUUID()
    await this.saleRepo.saveSession({
      id:          sessionId,
      tenantId:    cmd.tenantId,
      terminalId:  cmd.terminalId,
      userId:      cmd.userId,
      status:      'OPEN',
      openingCash: cmd.openingCash,
      closingCash: null,
      openedAt:    new Date(),
      closedAt:    null,
    })

    return ok({ sessionId })
  }
}
