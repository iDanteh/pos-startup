import { ValueObject } from '../../../../shared/domain/ValueObject'

interface EmailProps { value: string }

export class Email extends ValueObject<EmailProps> {
  private static readonly REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  static create(raw: string): Email {
    const value = raw.trim().toLowerCase()
    if (!Email.REGEX.test(value)) {
      throw new Error(`Email inválido: ${raw}`)
    }
    return new Email({ value })
  }

  get value(): string { return this.props.value }
  toString():  string { return this.props.value }
}
