import { getDatabase } from '../../database/database.js'
import { ValidationError, toInteger } from '../../shared/validation.js'
import * as productRepository from './productRepository.js'
import * as movementRepository from './movementRepository.js'

// Lógica de negocio del dominio inventario (ver seccion 5.1/5.2 de PROYECT_SPEC.md).
// Valida datos y decide que es correcto antes de tocar el repository. El repository
// no sabe nada de estas reglas.

export { ValidationError }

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

function normalizeQuantity(value, fieldLabel) {
  const numericValue = toInteger(value, fieldLabel)
  if (numericValue < 0) {
    throw new ValidationError(`${fieldLabel} no puede ser negativa.`)
  }
  if (numericValue > MAX_QUANTITY) {
    throw new ValidationError(`${fieldLabel} no puede superar ${MAX_QUANTITY}.`)
  }
  return numericValue
}

function normalizeName(name) {
  const trimmed = (name ?? '').trim()
  if (!trimmed) {
    throw new ValidationError('El nombre del producto es obligatorio.')
  }
  return trimmed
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

// Para montos (costo/precio): mismo criterio que normalizeQuantity (no negativos),
// pero con concordancia de genero correcta en el mensaje ("El costo... negativo").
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

export function getAllProducts() {
  return productRepository.findAll()
}

export function searchProducts(term) {
  const trimmed = (term ?? '').trim()
  if (!trimmed) {
    return productRepository.findAll()
  }
  return productRepository.search(trimmed)
}

export function getProductById(id) {
  const product = productRepository.findById(id)
  if (!product) {
    throw new ValidationError('El producto no existe.')
  }
  return product
}

export function createProduct({
  name,
  category,
  quantity,
  minimum_quantity,
  cost_price,
  sale_price
}) {
  const validName = normalizeName(name)
  const validQuantity = normalizeQuantity(quantity ?? 0, 'La cantidad inicial')
  const validMinimumQuantity = normalizeQuantity(minimum_quantity ?? 0, 'La cantidad mínima')
  const validCostPrice = normalizeNonNegativeAmount(cost_price ?? 0, 'El costo de compra')
  const validSalePrice = normalizeNonNegativeAmount(sale_price ?? 0, 'El precio de venta')

  return productRepository.insert({
    name: validName,
    category: category?.trim() || null,
    quantity: validQuantity,
    minimum_quantity: validMinimumQuantity,
    cost_price: validCostPrice,
    sale_price: validSalePrice
  })
}

// No acepta "quantity": la cantidad actual solo cambia mediante movimientos (Fase 4).
// cost_price/sale_price SI son editables aqui (a diferencia de quantity): son valores
// "actuales" del producto que la doctora puede ajustar libremente (ver VENTAS_SPEC.md 3.1).
export function updateProduct(id, { name, category, minimum_quantity, cost_price, sale_price }) {
  const existing = productRepository.findById(id)
  if (!existing) {
    throw new ValidationError('El producto no existe.')
  }

  const validName = normalizeName(name)
  const validMinimumQuantity = normalizeQuantity(
    minimum_quantity ?? existing.minimum_quantity,
    'La cantidad mínima'
  )
  const validCostPrice = normalizeNonNegativeAmount(
    cost_price ?? existing.cost_price,
    'El costo de compra'
  )
  const validSalePrice = normalizeNonNegativeAmount(
    sale_price ?? existing.sale_price,
    'El precio de venta'
  )

  return productRepository.update(id, {
    name: validName,
    category: category?.trim() || null,
    quantity: existing.quantity,
    minimum_quantity: validMinimumQuantity,
    cost_price: validCostPrice,
    sale_price: validSalePrice
  })
}

// Regla de negocio (ver seccion 9, "Eliminacion de productos" de PROYECT_SPEC.md):
// un producto con historial de movimientos no se elimina fisicamente, para preservar
// trazabilidad. Se detecta aqui, antes de llegar a la base de datos, para poder
// devolver un mensaje claro en vez de depender del error de SQLite (ON DELETE RESTRICT
// sigue existiendo como respaldo de integridad, pero el usuario no deberia verlo).
export function deleteProduct(id) {
  const existing = productRepository.findById(id)
  if (!existing) {
    throw new ValidationError('El producto no existe.')
  }

  const hasMovements = movementRepository.findByProductId(id).length > 0
  if (hasMovements) {
    throw new ValidationError(
      'No se puede eliminar: el producto tiene movimientos registrados en su historial.'
    )
  }

  productRepository.remove(id)
  return true
}

// Atomicidad (ver seccion 9, "Atomicidad de movimientos" de PROYECT_SPEC.md):
// insertar el movimiento y actualizar products.quantity ocurren dentro de la MISMA
// transaccion de better-sqlite3. Si algo falla a mitad de camino, ambos cambios se
// revierten. La transaccion vive aqui, nunca en los repositories.
export function registerEntry(productId, quantity) {
  const db = getDatabase()

  const run = db.transaction((id, qty) => {
    const product = productRepository.findById(id)
    if (!product) {
      throw new ValidationError('El producto no existe.')
    }

    const validQuantity = normalizePositiveQuantity(qty, 'La cantidad')
    const nextQuantity = product.quantity + validQuantity
    if (nextQuantity > MAX_QUANTITY) {
      throw new ValidationError(
        `El stock resultante (${nextQuantity}) no puede superar el máximo permitido (${MAX_QUANTITY}).`
      )
    }

    productRepository.updateQuantity(id, nextQuantity)
    const movement = movementRepository.insert({
      product_id: id,
      type: 'ENTRY',
      quantity: validQuantity
    })

    return { product: productRepository.findById(id), movement }
  })

  return run(productId, quantity)
}

export function registerExit(productId, quantity) {
  const db = getDatabase()

  const run = db.transaction((id, qty) => {
    const product = productRepository.findById(id)
    if (!product) {
      throw new ValidationError('El producto no existe.')
    }

    const validQuantity = normalizePositiveQuantity(qty, 'La cantidad')

    if (validQuantity > product.quantity) {
      throw new ValidationError(
        `No hay stock suficiente. Disponible: ${product.quantity}, solicitado: ${validQuantity}.`
      )
    }

    productRepository.updateQuantity(id, product.quantity - validQuantity)
    const movement = movementRepository.insert({
      product_id: id,
      type: 'EXIT',
      quantity: validQuantity
    })

    return { product: productRepository.findById(id), movement }
  })

  return run(productId, quantity)
}

export function getMovementHistory() {
  return movementRepository.findAll()
}

export function getMovementHistoryPage(options = {}) {
  const { limit, offset } = options ?? {}
  const validLimit = normalizePageLimit(limit)
  const validOffset = normalizePageOffset(offset)
  const items = movementRepository.findPage({ limit: validLimit, offset: validOffset })
  const total = movementRepository.countAll()
  return { items, total, limit: validLimit, offset: validOffset }
}

export function getMovementsByProduct(productId) {
  return movementRepository.findByProductId(productId)
}
