import { randomUUID                             } from 'crypto'
import { Result, ok, err                        } from '../../../../../shared/domain/Result'
import { AppError                               } from '../../../../../shared/domain/Result'
import { ICategoryRepository, CategorySnapshot  } from '../../../domain/repositories/IProductRepository'
import { CreateCategoryCommand                  } from './CreateCategoryCommand'

export class CreateCategoryHandler {
  constructor(private categoryRepo: ICategoryRepository) {}

  async execute(cmd: CreateCategoryCommand): Promise<Result<{ categoryId: string }, AppError>> {

    const all = await this.categoryRepo.findAll(cmd.tenantId)
    const duplicate = all.find(c => c.name.toLowerCase() === cmd.name.toLowerCase())
    if (duplicate) {
      return err({ code: 'CONFLICT', message: `La categoría "${cmd.name}" ya existe` })
    }

    const category: CategorySnapshot = {
      id:        randomUUID(),
      tenantId:  cmd.tenantId,
      parentId:  cmd.parentId  ?? null,
      name:      cmd.name,
      sortOrder: cmd.sortOrder ?? 0,
      isActive:  true,
    }

    await this.categoryRepo.save(category)
    return ok({ categoryId: category.id })
  }
}
