import { getDatabase } from '../../database/database.js'
import { ValidationError, isIsoDate, toInteger } from '../../shared/validation.js'
import * as salesRepository from './salesRepository.js'
import * as productRepository from '../inventory/productRepository.js'
import * as movementRepository from '../inventory/movementRepository.js'

// Logica de negocio del dominio ventas (ver VENTAS_SPEC.md). Depende de
// productRepository/movementRepository de inventory: dependencia unidireccional
// documentada en la seccion 2.2 (inventory nunca importa nada de sales).
//
// ValidationError viene del modulo compartido backend/shared/validation.js (C2),
// asi sales no depende del servicio de inventory. Se re-exporta para conservar
// compatibilidad con importaciones existentes.
export { ValidationError }

const DEFAULT_TOP_PRODUCTS_LIMIT = 10
const MIN_TOP_PRODUCTS_LIMIT = 1
const MAX_TOP_PRODUCTS_LIMIT = 100
const DEFAULT_PAGE_LIMIT = 50
const MIN_PAGE_LIMIT = 1
const MAX_PAGE_LIMIT = 200
const DEFAULT_PAGE_OFFSET = 0
const MAX_QUANTITY = 1_000_000
const MAX_AMOUNT = 1_000_000_000

function normalizePageLimit(value) {
  if (value === undefined) {
    return DEFAULT_PAGE_LIMIT
  }
  const numericLimit = toInteger(value, 'El límite')
  if (numericLimit < MIN_PAGE_LIMIT || numericLimit > MAX_PAGE_LIMIT) {
    throw new ValidationError(`El límite debe estar entre ${MIN_PAGE_LIMIT} y ${MAX_PAGE_LIMIT}.`)
  }
  return numericLimit
}

function normalizePageOffset(value) {
  if (value === undefined) {
    return DEFAULT_PAGE_OFFSET
  }
  const numericOffset = toInteger(value, 'El desplazamiento')
  if (numericOffset < 0) {
    throw new ValidationError('El desplazamiento no puede ser negativo.')
  }
  return numericOffset
}

function normalizePositiveQuantity(value, fieldLabel) {
  const numericValue = toInteger(value, fieldLabel)
  if (numericValue <= 0) {
    throw new ValidationError(`${fieldLabel} debe ser mayor que 0.`)
  }
  if (numericValue > MAX_QUANTITY) {
    throw new ValidationError(`${fieldLabel} no puede superar ${MAX_QUANTITY}.`)
  }
  return numericValue
}

function normalizeNonNegativeAmount(value, fieldLabel) {
  const numericValue = toInteger(value, fieldLabel)
  if (numericValue < 0) {
    throw new ValidationError(`${fieldLabel} no puede ser negativo.`)
  }
  if (numericValue > MAX_AMOUNT) {
    throw new ValidationError(`${fieldLabel} no puede superar ${MAX_AMOUNT}.`)
  }
  return numericValue
}

// Fecha local (YYYY-MM-DD), no UTC: toISOString() adelantaria el dia por la noche.
function todayAsSaleDate() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

// sale_date es la fecha "de negocio" (ver VENTAS_SPEC.md 3.2): la fija este service,
// por defecto hoy, editable por la doctora para registrar ventas retroactivas.
// Debe pasar isIsoDate (YYYY-MM-DD estricto) para que la comparacion de texto en
// los reportes sea exacta.
function normalizeSaleDate(value) {
  if (value === undefined || value === null || value === '') {
    return todayAsSaleDate()
  }
  if (!isIsoDate(value)) {
    throw new ValidationError('La fecha de la venta no es válida. Usa el formato YYYY-MM-DD.')
  }
  return value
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

function normalizeDateRange({ from, to } = {}) {
  const validFrom = normalizeOptionalIsoDate(from, 'La fecha inicial')
  const validTo = normalizeOptionalIsoDate(to, 'La fecha final')

  if (validFrom && validTo && validFrom > validTo) {
    throw new ValidationError('La fecha inicial no puede ser posterior a la fecha final.')
  }

  return { from: validFrom, to: validTo }
}

function normalizeReportLimit(value) {
  if (value === undefined) {
    return DEFAULT_TOP_PRODUCTS_LIMIT
  }
  const numericLimit = toInteger(value, 'El límite')
  if (numericLimit < MIN_TOP_PRODUCTS_LIMIT || numericLimit > MAX_TOP_PRODUCTS_LIMIT) {
    throw new ValidationError(
      `El límite debe estar entre ${MIN_TOP_PRODUCTS_LIMIT} y ${MAX_TOP_PRODUCTS_LIMIT}.`
    )
  }
  return numericLimit
}

// Atomicidad (ver seccion 4.2 de VENTAS_SPEC.md): la venta completa (cabecera +
// todas las lineas + sus movimientos de stock) ocurre en una unica transaccion.
// Si una linea falla (producto inexistente, stock insuficiente, monto invalido),
// TODA la venta se revierte - nunca queda una venta con solo algunas lineas aplicadas.
export function createSale(payload) {
  const { sale_date, items } = payload ?? {}

  if (!Array.isArray(items) || items.length === 0) {
    throw new ValidationError('Debes agregar al menos un producto a la venta.')
  }

  const validSaleDate = normalizeSaleDate(sale_date)
  const db = getDatabase()

  const run = db.transaction((saleDate, saleItems) => {
    const sale = salesRepository.insertSale({ sale_date: saleDate })

    const createdItems = saleItems.map((item) => {
      if (!item || typeof item !== 'object') {
        throw new ValidationError('Uno de los productos de la venta no existe.')
      }

      const product = productRepository.findById(item.product_id)
      if (!product) {
        throw new ValidationError('Uno de los productos de la venta no existe.')
      }

      // Productos marcados como solo para procedimientos no pueden venderse sueltos
      // (ver seccion 3.5 de PROCEDIMIENTOS_SPEC.md).
      if (!product.is_sellable) {
        throw new ValidationError(
          `"${product.name}" no se vende suelto. Regístralo en un procedimiento o cambia esta opción en Productos.`
        )
      }

      const validQuantity = normalizePositiveQuantity(
        item.quantity,
        `La cantidad de "${product.name}"`
      )
      const validUnitPrice = normalizeNonNegativeAmount(
        item.unit_price,
        `El precio de venta de "${product.name}"`
      )

      if (validQuantity > product.quantity) {
        throw new ValidationError(
          `No hay stock suficiente de "${product.name}". Disponible: ${product.quantity}, solicitado: ${validQuantity}.`
        )
      }

      // El movimiento de salida se crea aqui, dentro de la MISMA transaccion que
      // la venta (ver VENTAS_SPEC.md 2.3): sale_items.movement_id es lo que permite
      // distinguir despues una salida por venta de otra salida, sin tocar movements.
      const movement = movementRepository.insert({
        product_id: product.id,
        type: 'EXIT',
        quantity: validQuantity
      })
      productRepository.updateQuantity(product.id, product.quantity - validQuantity)

      // unit_cost es un snapshot automatico de products.cost_price en este instante
      // (ver VENTAS_SPEC.md 3.3) - nunca editable a mano, nunca se relee despues.
      return salesRepository.insertSaleItem({
        sale_id: sale.id,
        product_id: product.id,
        movement_id: movement.id,
        quantity: validQuantity,
        unit_price: validUnitPrice,
        unit_cost: product.cost_price
      })
    })

    return { sale, items: createdItems }
  })

  return run(validSaleDate, items)
}

// Anulacion (ver seccion 4.4 de VENTAS_SPEC.md): deja el stock y el historial de
// Movimientos exactamente como si la venta nunca hubiera existido.
//
// Orden real dentro de la transaccion (verificado en la Fase 1 sobre el esquema):
// hay que borrar la `sale` (que en cascada borra sus `sale_items`) ANTES de borrar
// los `movements` vinculados, porque `sale_items.movement_id` tiene ON DELETE
// RESTRICT - si se intenta borrar el movimiento mientras el sale_item todavia
// existe, SQLite rechaza el borrado.
export function cancelSale(saleId) {
  const db = getDatabase()

  const run = db.transaction((id) => {
    const sale = salesRepository.findSaleById(id)
    if (!sale) {
      throw new ValidationError('La venta no existe.')
    }

    const items = salesRepository.findItemsBySaleId(id)

    for (const item of items) {
      const product = productRepository.findById(item.product_id)
      if (!product) {
        throw new ValidationError('No se pudo restaurar el stock: el producto ya no existe.')
      }
      productRepository.updateQuantity(product.id, product.quantity + item.quantity)
    }

    salesRepository.remove(id)

    for (const item of items) {
      if (item.movement_id !== null && item.movement_id !== undefined) {
        movementRepository.remove(item.movement_id)
      }
    }

    return true
  })

  return run(saleId)
}

export function getSalesPage(options = {}) {
  const { limit, offset } = options ?? {}
  const validLimit = normalizePageLimit(limit)
  const validOffset = normalizePageOffset(offset)
  const items = salesRepository.findPage({ limit: validLimit, offset: validOffset })
  const total = salesRepository.countAll()
  return { items, total, limit: validLimit, offset: validOffset }
}

export function getSaleItems(saleId) {
  return salesRepository.findItemsBySaleId(saleId)
}

export function getSummary(filters = {}) {
  const { from, to } = normalizeDateRange(filters ?? {})
  return salesRepository.getSummary({ from, to })
}

export function getTopProducts(filters = {}) {
  const { from, to, metric, limit } = filters ?? {}
  const range = normalizeDateRange({ from, to })
  const validLimit = normalizeReportLimit(limit)
  return salesRepository.getTopProducts({ ...range, metric, limit: validLimit })
}
