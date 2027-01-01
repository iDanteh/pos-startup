/**
 * Formateo de valores para la UI.
 *
 * Por qué Intl.NumberFormat en lugar de hardcodear el símbolo:
 *   - Maneja correctamente miles y decimales según locale.
 *   - Futuro: si el tenant cambia currency a USD, solo cambia el config.
 */

const mxnFormatter = new Intl.NumberFormat('es-MX', {
  style:                 'currency',
  currency:              'MXN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** Formatea un número como moneda MXN. Ej: 1234.5 → "$1,234.50" */
export function formatMXN(amount: number): string {
  return mxnFormatter.format(amount)
}

/** Formatea solo el número sin símbolo. Ej: 1234.5 → "1,234.50" */
export function formatNum(amount: number): string {
  return mxnFormatter.format(amount).replace('$', '').trim()
}

const dateFormatter = new Intl.DateTimeFormat('es-MX', {
  day:   '2-digit',
  month: 'short',
  year:  'numeric',
})

const timeFormatter = new Intl.DateTimeFormat('es-MX', {
  hour:   '2-digit',
  minute: '2-digit',
  hour12: true,
})

export function formatDate(date: string | Date): string {
  return dateFormatter.format(new Date(date))
}

export function formatTime(date: string | Date): string {
  return timeFormatter.format(new Date(date))
}

export function formatDateTime(date: string | Date): string {
  const d = new Date(date)
  return `${dateFormatter.format(d)}, ${timeFormatter.format(d)}`
}
