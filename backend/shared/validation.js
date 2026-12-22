// Validacion compartida por los dominios del backend (contrato C2 de ROADMAP.md).
// Sin dependencias: inventory y sales importan desde aqui, asi sales no depende
// del servicio de inventory (VENTAS_SPEC.md 2.2).

// ipcResult.js reconoce este error por su `name` y devuelve su mensaje al Renderer.
export class ValidationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ValidationError'
  }
}

const INTEGER_STRING = /^[+-]?\d+$/

// Acepta enteros (3) y cadenas de enteros ('3', '-2'); rechaza decimales (1.5,
// '1.5'), cadenas vacias, null/undefined, booleanos, NaN, Infinity y enteros fuera
// del rango seguro de JavaScript. No valida el rango: eso lo decide cada servicio.
export function toInteger(value, label) {
  let candidate = null

  if (typeof value === 'number') {
    candidate = value
  } else if (typeof value === 'string' && INTEGER_STRING.test(value.trim())) {
    candidate = Number(value.trim())
  }

  if (candidate === null || !Number.isSafeInteger(candidate)) {
    throw new ValidationError(`${label} debe ser un número entero.`)
  }

  // Normaliza -0 a 0.
  return candidate === 0 ? 0 : candidate
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

// true solo para cadenas YYYY-MM-DD que son una fecha de calendario valida
// (rechaza '2026-02-30', '2026-13-01', '1 dic', fechas con hora, etc.).
export function isIsoDate(value) {
  if (typeof value !== 'string') {
    return false
  }

  const match = ISO_DATE.exec(value)
  if (!match) {
    return false
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  if (month < 1 || month > 12 || day < 1) {
    return false
  }

  const daysInMonth = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return day <= daysInMonth[month - 1]
}
