// Result<T, E> — manejo de errores explícito sin excepciones.
// Cada use case retorna ok(value) o err(error).
// TypeScript obliga al caller a manejar ambos casos.

export type Result<T, E = AppError> = OkResult<T> | ErrResult<E>

interface OkResult<T>  { readonly ok: true;  readonly value: T }
interface ErrResult<E> { readonly ok: false; readonly error: E }

export const ok  = <T>(value: T): OkResult<T>  => ({ ok: true,  value })
export const err = <E>(error: E): ErrResult<E> => ({ ok: false, error })

// ----------------------------------------------------------------
// Errores de dominio tipados
// ----------------------------------------------------------------
export type AppError = {
  code:    ErrorCode
  message: string
  details?: unknown
}

export type ErrorCode =
  // Auth
  | 'INVALID_CREDENTIALS'
  | 'TOKEN_EXPIRED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'TENANT_NOT_FOUND'
  | 'TENANT_INACTIVE'
  | 'USER_NOT_FOUND'
  | 'USER_ALREADY_EXISTS'
  | 'USER_INACTIVE'
  // Session
  | 'SESSION_NOT_OPEN'
  | 'SESSION_ALREADY_OPEN'
  // Products
  | 'PRODUCT_NOT_FOUND'
  | 'PRODUCT_INACTIVE'
  | 'VARIANT_NOT_FOUND'
  // Sales
  | 'SALE_NOT_FOUND'
  | 'SALE_ALREADY_CLOSED'
  | 'INSUFFICIENT_PAYMENT'
  | 'SALE_CREATION_FAILED'
  // Inventory
  | 'INSUFFICIENT_STOCK'
  | 'STOCK_ENTRY_NOT_FOUND'
  // Restaurant
  | 'MODULE_NOT_ENABLED'
  | 'ZONE_NOT_FOUND'
  | 'TABLE_NOT_FOUND'
  | 'TABLE_NOT_AVAILABLE'
  | 'TABLE_OCCUPIED'
  | 'ORDER_NOT_FOUND'
  | 'ORDER_ALREADY_CLOSED'
  | 'COMANDA_NOT_FOUND'
  // Generic
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INTERNAL_ERROR'
