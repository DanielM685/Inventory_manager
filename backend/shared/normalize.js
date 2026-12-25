import { ValidationError, isIsoDate, toInteger } from './validation.js'

// Normalizacion compartida entre dominios del backend (contrato C16 de ROADMAP.md).
// Conserva los limites y mensajes vigentes de backend/modules/sales/salesService.js.
const DEFAULT_REPORT_LIMIT = 10
const MIN_REPORT_LIMIT = 1
const MAX_REPORT_LIMIT = 100
const DEFAULT_PAGE_LIMIT = 50
const MIN_PAGE_LIMIT = 1
const MAX_PAGE_LIMIT = 200
const DEFAULT_PAGE_OFFSET = 0

export const MAX_QUANTITY = 1_000_000
export const MAX_AMOUNT = 1_000_000_000

// Fecha local (YYYY-MM-DD), no UTC: toISOString() adelantaria el dia por la noche.
export function todayLocalIso() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export function normalizePage({ limit, offset } = {}) {
  let validLimit = DEFAULT_PAGE_LIMIT
  if (limit !== undefined) {
    validLimit = toInteger(limit, 'El límite')
    if (validLimit < MIN_PAGE_LIMIT || validLimit > MAX_PAGE_LIMIT) {
      throw new ValidationError(`El límite debe estar entre ${MIN_PAGE_LIMIT} y ${MAX_PAGE_LIMIT}.`)
    }
  }

  let validOffset = DEFAULT_PAGE_OFFSET
  if (offset !== undefined) {
    validOffset = toInteger(offset, 'El desplazamiento')
    if (validOffset < 0) {
      throw new ValidationError('El desplazamiento no puede ser negativo.')
    }
  }

  return { limit: validLimit, offset: validOffset }
}

export function normalizePositiveQuantity(value, label) {
  const numericValue = toInteger(value, label)
  if (numericValue <= 0) {
    throw new ValidationError(`${label} debe ser mayor que 0.`)
  }
  if (numericValue > MAX_QUANTITY) {
    throw new ValidationError(`${label} no puede superar ${MAX_QUANTITY}.`)
  }
  return numericValue
}

export function normalizeNonNegativeAmount(value, label) {
  const numericValue = toInteger(value, label)
  if (numericValue < 0) {
    throw new ValidationError(`${label} no puede ser negativo.`)
  }
  if (numericValue > MAX_AMOUNT) {
    throw new ValidationError(`${label} no puede superar ${MAX_AMOUNT}.`)
  }
  return numericValue
}

function normalizeOptionalIsoDate(value, fieldLabel) {
  if (value === undefined || value === null || value === '') {
    return null
  }
  if (!isIsoDate(value)) {
    throw new ValidationError(`${fieldLabel} no es válida. Usa el formato YYYY-MM-DD.`)
  }
  return value
}

export function normalizeDateRange({ from, to } = {}) {
  const validFrom = normalizeOptionalIsoDate(from, 'La fecha inicial')
  const validTo = normalizeOptionalIsoDate(to, 'La fecha final')

  if (validFrom && validTo && validFrom > validTo) {
    throw new ValidationError('La fecha inicial no puede ser posterior a la fecha final.')
  }

  return { from: validFrom, to: validTo }
}

export function normalizeReportLimit(value) {
  if (value === undefined) {
    return DEFAULT_REPORT_LIMIT
  }
  const numericLimit = toInteger(value, 'El límite')
  if (numericLimit < MIN_REPORT_LIMIT || numericLimit > MAX_REPORT_LIMIT) {
    throw new ValidationError(
      `El límite debe estar entre ${MIN_REPORT_LIMIT} y ${MAX_REPORT_LIMIT}.`
    )
  }
  return numericLimit
}
