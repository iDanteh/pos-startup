import { AggregateRoot } from '../../../../shared/domain/AggregateRoot'

export type BusinessType = 'RESTAURANT' | 'GROCERY' | 'RETAIL' | 'PHARMACY'

interface TenantProps {
  name:         string
  slug:         string
  businessType: BusinessType
  rfc?:         string
  phone?:       string
  isActive:     boolean
  createdAt:    Date
}

export class Tenant extends AggregateRoot<TenantProps> {

  static create(props: Omit<TenantProps, 'isActive' | 'createdAt'>, id?: string): Tenant {
    return new Tenant({ ...props, isActive: true, createdAt: new Date() }, id)
  }

  static reconstitute(props: TenantProps, id: string): Tenant {
    return new Tenant(props, id)
  }

  get name():         string              { return this.props.name         }
  get slug():         string              { return this.props.slug         }
  get businessType(): BusinessType        { return this.props.businessType }
  get isActive():     boolean             { return this.props.isActive     }
  get createdAt():    Date                { return this.props.createdAt    }
  get rfc():          string | undefined  { return this.props.rfc          }
  get phone():        string | undefined  { return this.props.phone        }
}
