import bcrypt                  from 'bcrypt'
import { Pool               } from 'pg'
import { Result, ok, err    } from '../../../../../shared/domain/Result'
import { AppError           } from '../../../../../shared/domain/Result'
import { Tenant             } from '../../../domain/entities/Tenant'
import { User               } from '../../../domain/entities/User'
import { Email              } from '../../../domain/value-objects/Email'
import { ITenantRepository  } from '../../../domain/repositories/ITenantRepository'
import { IUserRepository    } from '../../../domain/repositories/IUserRepository'
import { UnitOfWork         } from '../../../../../shared/infrastructure/database/UnitOfWork'
import { RegisterTenantCommand } from './RegisterTenantCommand'
import { AccountingRepository } from '../../../../accounting/infrastructure/repositories/AccountingRepository'

// Permisos del Owner: acceso total
const OWNER_PERMISSIONS = [
  'sales:create', 'sales:refund', 'sales:discount',
  'inventory:read', 'inventory:write',
  'products:manage',
  'reports:view', 'reports:export',
  'accounting:view', 'accounting:write',
  'users:manage', 'config:manage',
  'restaurant:read', 'restaurant:create', 'restaurant:kitchen',
]

export class RegisterTenantHandler {
  constructor(
    private tenantRepo: ITenantRepository,
    private userRepo:   IUserRepository,
    private uow:        UnitOfWork,
    private pool:       Pool,
    private bcryptRounds: number,
  ) {}

  async execute(cmd: RegisterTenantCommand): Promise<Result<{ tenantId: string; userId: string }, AppError>> {

    // 1. Validar slug único
    const existing = await this.tenantRepo.findBySlug(cmd.slug)
    if (existing) {
      return err({ code: 'CONFLICT', message: `El slug "${cmd.slug}" ya está en uso` })
    }

    // 2. Validar email
    let email: Email
    try {
      email = Email.create(cmd.ownerEmail)
    } catch {
      return err({ code: 'VALIDATION_ERROR', message: 'Email inválido' })
    }

    // 3. Hash del password
    const passwordHash = await bcrypt.hash(cmd.ownerPassword, this.bcryptRounds)

    // 4. Crear entidades de dominio
    const tenant = Tenant.create({
      name:         cmd.tenantName,
      slug:         cmd.slug,
      businessType: cmd.businessType,
    })

    // 5. Crear rol owner en la DB y luego el usuario
    // Todo en una sola transacción ACID
    try {
      await this.uow.begin()
      const client = this.uow.client

      // Insertar tenant
      await client.query(
        `INSERT INTO tenants (id, name, slug, business_type, is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, TRUE, NOW(), NOW())`,
        [tenant.id, tenant.name, tenant.slug, tenant.businessType]
      )

      // Insertar config por defecto
      await client.query(
        `INSERT INTO tenant_configs (tenant_id, currency, timezone, tax_rate,
                                     invoice_enabled, modules, printer_config, behavior_flags)
         VALUES ($1, 'MXN', 'America/Mexico_City', 0.1600, FALSE, '[]', '{}', '{}')`,
        [tenant.id]
      )

      // Insertar suscripción FREE
      await client.query(
        `INSERT INTO subscriptions (tenant_id, plan, status, created_at)
         VALUES ($1, 'FREE', 'TRIAL', NOW())`,
        [tenant.id]
      )

      // Insertar rol OWNER del sistema
      const roleResult = await client.query(
        `INSERT INTO roles (tenant_id, name, is_system, created_at)
         VALUES ($1, 'OWNER', TRUE, NOW())
         RETURNING id`,
        [tenant.id]
      )
      const roleId: string = roleResult.rows[0].id

      // Insertar permisos del owner
      for (const permission of OWNER_PERMISSIONS) {
        await client.query(
          `INSERT INTO role_permissions (role_id, permission) VALUES ($1, $2)`,
          [roleId, permission]
        )
      }

      // Crear almacén principal (warehouse default) del tenant.
      // Por qué aquí y no en Inventory: el tenant debe tener al menos 1 almacén
      // desde el primer segundo, o los ajustes de stock fallarían sin un warehouseId.
      // Al hacerlo en esta misma transacción, garantizamos consistencia ACID:
      // si algo falla, no queda un tenant sin almacén ni un almacén sin tenant.
      await client.query(
        `INSERT INTO warehouses (tenant_id, name, is_default, is_active, created_at)
         VALUES ($1, 'Almacén Principal', TRUE, TRUE, NOW())`,
        [tenant.id]
      )

      // Crear catálogo de cuentas contables por defecto.
      // Por qué aquí: el primer asiento de venta puede llegar segundos después de
      // registrar el tenant; si las cuentas no existen el asiento simplemente se omite.
      // Al crearlas en esta misma tx garantizamos que siempre están disponibles.
      const accountingRepo = new AccountingRepository(this.pool)
      await accountingRepo.ensureDefaultAccounts(tenant.id, client)

      // Crear roles por defecto del tenant
      const DEFAULT_ROLES: { name: string; permissions: string[] }[] = [
        {
          name: 'CASHIER',
          permissions: ['sales:create', 'products:manage'],
        },
        {
          name: 'WAITER',
          permissions: ['restaurant:read', 'restaurant:create', 'sales:create', 'products:manage'],
        },
        {
          name: 'KITCHEN',
          permissions: ['restaurant:kitchen'],
        },
        {
          name: 'MANAGER',
          permissions: [
            'sales:create', 'sales:refund', 'sales:discount',
            'inventory:read', 'inventory:write',
            'products:manage',
            'reports:view',
            'restaurant:read', 'restaurant:create', 'restaurant:kitchen',
            'accounting:view',
          ],
        },
      ]

      for (const role of DEFAULT_ROLES) {
        const defaultRoleResult = await client.query(
          `INSERT INTO roles (id, tenant_id, name, is_system, created_at)
           VALUES (gen_random_uuid(), $1, $2, FALSE, NOW())
           ON CONFLICT (tenant_id, name) DO NOTHING
           RETURNING id`,
          [tenant.id, role.name],
        )
        // Si el rol ya existía (DO NOTHING), no insertamos permisos duplicados
        if (defaultRoleResult.rowCount === 0) continue
        const defaultRoleId: string = defaultRoleResult.rows[0].id
        for (const permission of role.permissions) {
          await client.query(
            `INSERT INTO role_permissions (role_id, permission) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [defaultRoleId, permission],
          )
        }
      }

      // Crear usuario owner
      const user = User.create({
        tenantId:     tenant.id,
        name:         cmd.ownerName,
        email,
        passwordHash,
        roleId,
        permissions:  OWNER_PERMISSIONS,
      })

      await client.query(
        `INSERT INTO users (id, tenant_id, name, email, password_hash, role_id,
                            is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE, NOW(), NOW())`,
        [user.id, user.tenantId, user.name, user.email.value, user.passwordHash, user.roleId]
      )

      await this.uow.commit()

      return ok({ tenantId: tenant.id, userId: user.id })

    } catch (error) {
      await this.uow.rollback()
      console.error('[RegisterTenantHandler] Error:', error)
      return err({ code: 'INTERNAL_ERROR', message: 'Error al registrar el negocio' })
    }
  }
}
