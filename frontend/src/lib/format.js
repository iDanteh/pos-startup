/**
 * Formateo de valores para la UI.
 *
 * Por qué Intl.NumberFormat en lugar de hardcodear el símbolo:
 *   - Maneja correctamente miles y decimales según locale.
 *   - Futuro: si el tenant cambia currency a USD, solo cambia el config.
 */
const mxnFormatter = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});
/** Formatea un número como moneda MXN. Ej: 1234.5 → "$1,234.50" */
export function formatMXN(amount) {
    return mxnFormatter.format(amount);
}
/** Formatea solo el número sin símbolo. Ej: 1234.5 → "1,234.50" */
export function formatNum(amount) {
    return mxnFormatter.format(amount).replace('$', '').trim();
}
const dateFormatter = new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
});
const timeFormatter = new Intl.DateTimeFormat('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
});
export function formatDate(date) {
    return dateFormatter.format(new Date(date));
}
export function formatTime(date) {
    return timeFormatter.format(new Date(date));
}
export function formatDateTime(date) {
    const d = new Date(date);
    return `${dateFormatter.format(d)}, ${timeFormatter.format(d)}`;
}
