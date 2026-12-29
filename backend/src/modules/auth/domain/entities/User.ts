import { AggregateRoot } from '../../../../shared/domain/AggregateRoot'
import { Email          } from '../value-objects/Email'

interface UserProps {
  tenantId:     string
  name:         string
  email:        Email
  passwordHash: string
  pinHash?:     string
  roleId:       string
  permissions:  string[]
  isActive:     boolean
  createdAt:    Date
}

export class User extends AggregateRoot<UserProps> {

  static create(props: Omit<UserProps, 'isActive' | 'createdAt'>, id?: string): User {
    return new User({ ...props, isActive: true, createdAt: new Date() }, id)
  }

  static reconstitute(props: UserProps, id: string): User {
    return new User(props, id)
  }

  get tenantId():     string              { return this.props.tenantId     }
  get name():         string              { return this.props.name         }
  get email():        Email               { return this.props.email        }
  get passwordHash(): string              { return this.props.passwordHash }
  get pinHash():      string | undefined  { return this.props.pinHash      }
  get roleId():       string              { return this.props.roleId       }
  get permissions():  string[]            { return this.props.permissions  }
  get isActive():     boolean             { return this.props.isActive     }
  get createdAt():    Date                { return this.props.createdAt    }
}
