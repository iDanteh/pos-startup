// Los Value Objects no tienen identidad — se comparan por sus atributos.
// Son inmutables: una vez creados no se modifican, se reemplazan.

export abstract class ValueObject<TProps> {
  protected readonly props: Readonly<TProps>

  constructor(props: TProps) {
    this.props = Object.freeze({ ...props })
  }

  equals(other: ValueObject<TProps>): boolean {
    return JSON.stringify(this.props) === JSON.stringify(other.props)
  }
}
