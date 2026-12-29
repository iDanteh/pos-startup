import { randomUUID } from 'crypto'

export abstract class Entity<TProps> {
  protected readonly _id: string
  // props es protected para que las subclases accedan pero no se exponga al exterior
  protected props: TProps

  constructor(props: TProps, id?: string) {
    this._id   = id ?? randomUUID()
    this.props = props
  }

  get id(): string { return this._id }

  equals(other: Entity<TProps>): boolean {
    return this._id === other._id
  }
}
