import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ValidationError as SharedValidationError } from '../backend/shared/validation.js'
import {
  ValidationError,
  createProduct,
  deleteProduct,
  getAllProducts,
  getMovementHistory,
  getProductById,
  registerEntry,
  registerExit,
  updateProduct
} from '../backend/modules/inventory/inventoryService.js'
import * as dashboardService from '../backend/modules/inventory/dashboardService.js'
import * as movementRepository from '../backend/modules/inventory/movementRepository.js'
import { createTempDb } from './helpers/tempDb.mjs'

describe('inventoryService: validacion de enteros y ValidationError compartido', () => {
  let tmp

  beforeEach(() => {
    tmp = createTempDb()
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('re-exporta el mismo ValidationError de backend/shared/validation.js', () => {
    assert.strictEqual(ValidationError, SharedValidationError)
  })

  it('acepta cadenas numericas enteras como "3" en createProduct, updateProduct, entry y exit', () => {
    const created = createProduct({
      name: 'Guantes',
      category: 'Insumos',
      quantity: '3',
      minimum_quantity: '2',
      cost_price: '1500',
      sale_price: '2500'
    })

    assert.equal(created.quantity, 3)
    assert.equal(created.minimum_quantity, 2)
    assert.equal(created.cost_price, 1500)
    assert.equal(created.sale_price, 2500)

    const updated = updateProduct(created.id, {
      name: 'Guantes Nitrilo',
      category: 'Insumos',
      minimum_quantity: '4',
      cost_price: '1600',
      sale_price: '2600'
    })

    assert.equal(updated.quantity, 3)
    assert.equal(updated.minimum_quantity, 4)
    assert.equal(updated.cost_price, 1600)
    assert.equal(updated.sale_price, 2600)

    const entry = registerEntry(created.id, '3')
    assert.equal(entry.product.quantity, 6)
    assert.equal(entry.movement.quantity, 3)
    assert.equal(entry.movement.type, 'ENTRY')

    const exit = registerExit(created.id, '3')
    assert.equal(exit.product.quantity, 3)
    assert.equal(exit.movement.quantity, 3)
    assert.equal(exit.movement.type, 'EXIT')
  })

  it('rechaza 1.5 y "" en todos los campos numericos de createProduct', () => {
    const cases = [
      { field: 'quantity', label: 'La cantidad inicial' },
      { field: 'minimum_quantity', label: 'La cantidad mínima' },
      { field: 'cost_price', label: 'El costo de compra' },
      { field: 'sale_price', label: 'El precio de venta' }
    ]

    for (const { field, label } of cases) {
      for (const badValue of [1.5, '']) {
        assert.throws(
          () => createProduct({ name: 'Jeringa', [field]: badValue }),
          (error) =>
            error instanceof SharedValidationError &&
            error.name === 'ValidationError' &&
            error.message === `${label} debe ser un número entero.`
        )
      }
    }

    assert.equal(getAllProducts().length, 0)
  })

  it('rechaza 1.5 y "" en todos los campos numericos de updateProduct', () => {
    const product = createProduct({
      name: 'Alcohol',
      quantity: 10,
      minimum_quantity: 2,
      cost_price: 500,
      sale_price: 1000
    })

    const cases = [
      { field: 'minimum_quantity', label: 'La cantidad mínima' },
      { field: 'cost_price', label: 'El costo de compra' },
      { field: 'sale_price', label: 'El precio de venta' }
    ]

    for (const { field, label } of cases) {
      for (const badValue of [1.5, '']) {
        assert.throws(
          () => updateProduct(product.id, { name: 'Alcohol', [field]: badValue }),
          (error) =>
            error instanceof SharedValidationError &&
            error.name === 'ValidationError' &&
            error.message === `${label} debe ser un número entero.`
        )
      }
    }

    const unchanged = getProductById(product.id)
    assert.equal(unchanged.minimum_quantity, 2)
    assert.equal(unchanged.cost_price, 500)
    assert.equal(unchanged.sale_price, 1000)
  })

  it('rechaza 1.5, "" y 0 en registerEntry y registerExit', () => {
    const product = createProduct({ name: 'Gasas', quantity: 10 })

    for (const badValue of [1.5, '']) {
      assert.throws(() => registerEntry(product.id, badValue), {
        name: 'ValidationError',
        message: 'La cantidad debe ser un número entero.'
      })
      assert.throws(() => registerExit(product.id, badValue), {
        name: 'ValidationError',
        message: 'La cantidad debe ser un número entero.'
      })
    }

    for (const nonPositive of [0, -2, '0', '-2']) {
      assert.throws(() => registerEntry(product.id, nonPositive), {
        name: 'ValidationError',
        message: 'La cantidad debe ser mayor que 0.'
      })
      assert.throws(() => registerExit(product.id, nonPositive), {
        name: 'ValidationError',
        message: 'La cantidad debe ser mayor que 0.'
      })
    }

    assert.equal(getProductById(product.id).quantity, 10)
    assert.equal(getMovementHistory().length, 0)
  })

  it('conserva los mensajes de rango para negativos en createProduct', () => {
    assert.throws(() => createProduct({ name: 'A', quantity: -1 }), {
      name: 'ValidationError',
      message: 'La cantidad inicial no puede ser negativa.'
    })
    assert.throws(() => createProduct({ name: 'A', minimum_quantity: -1 }), {
      name: 'ValidationError',
      message: 'La cantidad mínima no puede ser negativa.'
    })
    assert.throws(() => createProduct({ name: 'A', cost_price: -1 }), {
      name: 'ValidationError',
      message: 'El costo de compra no puede ser negativo.'
    })
    assert.throws(() => createProduct({ name: 'A', sale_price: -1 }), {
      name: 'ValidationError',
      message: 'El precio de venta no puede ser negativo.'
    })
  })
})

describe('inventoryService: reglas de stock y eliminacion', () => {
  let tmp

  beforeEach(() => {
    tmp = createTempDb()
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('rechaza una salida mayor que el stock sin modificar producto ni movimientos', () => {
    const product = createProduct({ name: 'Tapabocas', quantity: 5 })

    assert.throws(() => registerExit(product.id, 6), {
      name: 'ValidationError',
      message: 'No hay stock suficiente. Disponible: 5, solicitado: 6.'
    })

    assert.equal(getProductById(product.id).quantity, 5)
    assert.equal(getMovementHistory().length, 0)
  })

  it('impide eliminar un producto con movimientos y permite eliminar uno sin movimientos', () => {
    const withMovements = createProduct({ name: 'Algodon', quantity: 5 })
    const withoutMovements = createProduct({ name: 'Vendas', quantity: 5 })

    registerEntry(withMovements.id, 2)

    assert.throws(() => deleteProduct(withMovements.id), {
      name: 'ValidationError',
      message: 'No se puede eliminar: el producto tiene movimientos registrados en su historial.'
    })
    assert.equal(getProductById(withMovements.id).name, 'Algodon')

    assert.equal(deleteProduct(withoutMovements.id), true)
    assert.equal(getAllProducts().length, 1)
  })
})

describe('dashboardService y movementRepository.countSince (C3)', () => {
  let tmp

  beforeEach(() => {
    tmp = createTempDb()
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('recentMovementsCount cuenta los 12 movimientos recientes sin tope y getRecentMovements sigue devolviendo 10', () => {
    const product = createProduct({ name: 'Suero', quantity: 0, minimum_quantity: 5 })

    for (let i = 0; i < 12; i += 1) {
      registerEntry(product.id, 1)
    }

    const summary = dashboardService.getSummary()
    assert.deepEqual(summary, {
      totalProducts: 1,
      lowStockCount: 0,
      recentMovementsCount: 12
    })

    const recent = dashboardService.getRecentMovements()
    assert.equal(recent.length, 10)
  })

  it('excluye movimientos de mas de 7 dias de recentMovementsCount y countSince', () => {
    const p1 = createProduct({ name: 'Bisturi', quantity: 2, minimum_quantity: 5 })
    const p2 = createProduct({ name: 'Pinzas', quantity: 10, minimum_quantity: 2 })

    const oldMovement = registerEntry(p1.id, 1).movement
    const recentMovement = registerEntry(p2.id, 1).movement

    tmp.db
      .prepare(
        "UPDATE movements SET created_at = STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now', '-8 days') WHERE id = ?"
      )
      .run(oldMovement.id)

    const summary = dashboardService.getSummary()
    assert.deepEqual(summary, {
      totalProducts: 2,
      lowStockCount: 1,
      recentMovementsCount: 1
    })

    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
    assert.equal(movementRepository.countSince(threeDaysAgo), 1)
    assert.equal(movementRepository.countSince(tenDaysAgo), 2)
    assert.equal(movementRepository.countSince(recentMovement.created_at), 1)
  })
})
