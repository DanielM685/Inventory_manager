import { getDatabase } from '../../database/database.js'
import * as salesRepository from './salesRepository.js'
import * as productRepository from '../inventory/productRepository.js'
import * as movementRepository from '../inventory/movementRepository.js'

// Logica de negocio del dominio ventas (ver VENTAS_SPEC.md). Depende de
// productRepository/movementRepository de inventory: dependencia unidireccional
// documentada en la seccion 2.2 (inventory nunca importa nada de sales).
//
// ValidationError es una clase propia (no se importa la de inventoryService) para
// no depender de la capa de servicio de otro dominio: solo repositories, tal como
// establece la seccion 2.2. electron/ipc/ipcResult.js distingue el tipo por
// error.name, asi que ambas clases son compatibles con el mismo contrato IPC.
export class ValidationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ValidationError'
  }
}

function normalizePositiveQuantity(value, fieldLabel) {
  const numericValue = Number(value)
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    throw new ValidationError(`${fieldLabel} debe ser mayor que 0.`)
  }
  return numericValue
}

function normalizeNonNegativeAmount(value, fieldLabel) {
  const numericValue = Number(value)
  if (!Number.isFinite(numericValue) || numericValue < 0) {
    throw new ValidationError(`${fieldLabel} no puede ser negativo.`)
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
function normalizeSaleDate(value) {
  if (!value) {
    return todayAsSaleDate()
  }
  const trimmed = String(value).trim()
  if (!trimmed || Number.isNaN(Date.parse(trimmed))) {
    throw new ValidationError('La fecha de la venta no es válida.')
  }
  return trimmed
}

// Atomicidad (ver seccion 4.2 de VENTAS_SPEC.md): la venta completa (cabecera +
// todas las lineas + sus movimientos de stock) ocurre en una unica transaccion.
// Si una linea falla (producto inexistente, stock insuficiente, monto invalido),
// TODA la venta se revierte - nunca queda una venta con solo algunas lineas aplicadas.
export function createSale({ sale_date, items }) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ValidationError('Debes agregar al menos un producto a la venta.')
  }

  const validSaleDate = normalizeSaleDate(sale_date)
  const db = getDatabase()

  const run = db.transaction((saleDate, saleItems) => {
    const sale = salesRepository.insertSale({ sale_date: saleDate })

    const createdItems = saleItems.map((item) => {
      const product = productRepository.findById(item.product_id)
      if (!product) {
        throw new ValidationError('Uno de los productos de la venta no existe.')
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
  const sale = salesRepository.findSaleById(saleId)
  if (!sale) {
    throw new ValidationError('La venta no existe.')
  }

  const db = getDatabase()

  const run = db.transaction((id) => {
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
      movementRepository.remove(item.movement_id)
    }

    return true
  })

  return run(saleId)
}

export function getAllSales() {
  return salesRepository.findAll()
}

export function getSaleItems(saleId) {
  return salesRepository.findItemsBySaleId(saleId)
}

export function getSummary({ from, to } = {}) {
  return salesRepository.getSummary({ from: from || null, to: to || null })
}

export function getTopProducts({ from, to, metric, limit } = {}) {
  return salesRepository.getTopProducts({ from: from || null, to: to || null, metric, limit })
}
