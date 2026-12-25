import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ValidationError as SharedValidationError } from '../backend/shared/validation.js'
import {
  PRODUCT_UNITS,
  ValidationError,
  createProduct,
  deleteProduct,
  getAllProducts,
  getMovementHistoryPage,
  getMovementsByProduct,
  getProductById,
  registerEntry,
  registerExit,
  updateProduct
} from '../backend/modules/inventory/inventoryService.js'
import * as dashboardService from '../backend/modules/inventory/dashboardService.js'
import * as movementRepository from '../backend/modules/inventory/movementRepository.js'
import { UNIT_OPTIONS } from '../src/utils/units.js'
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
    assert.equal(getMovementHistoryPage().total, 0)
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
    assert.equal(getMovementHistoryPage().total, 0)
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

  it('findRecent y findByProductId desempatan por movements.id DESC cuando created_at coincide', () => {
    const product = createProduct({ name: 'Jeringa', quantity: 0 })

    const m1 = registerEntry(product.id, 1).movement
    const m2 = registerEntry(product.id, 2).movement
    const m3 = registerEntry(product.id, 3).movement

    tmp.db.prepare("UPDATE movements SET created_at = '2026-05-01T10:00:00.000Z'").run()

    const recent = movementRepository.findRecent(10)
    assert.deepEqual(
      recent.map((m) => m.id),
      [m3.id, m2.id, m1.id]
    )

    const byProduct = movementRepository.findByProductId(product.id)
    assert.deepEqual(
      byProduct.map((m) => m.id),
      [m3.id, m2.id, m1.id]
    )
  })
})

describe('inventoryService: topes de cantidades y montos (N5)', () => {
  const MAX_QUANTITY = 1_000_000
  const MAX_AMOUNT = 1_000_000_000
  let tmp

  beforeEach(() => {
    tmp = createTempDb()
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('acepta exactamente los topes en createProduct, updateProduct, registerEntry y registerExit', () => {
    const created = createProduct({
      name: 'Insumo Max',
      quantity: MAX_QUANTITY,
      minimum_quantity: MAX_QUANTITY,
      cost_price: MAX_AMOUNT,
      sale_price: MAX_AMOUNT
    })

    assert.equal(created.quantity, MAX_QUANTITY)
    assert.equal(created.minimum_quantity, MAX_QUANTITY)
    assert.equal(created.cost_price, MAX_AMOUNT)
    assert.equal(created.sale_price, MAX_AMOUNT)

    const updated = updateProduct(created.id, {
      name: 'Insumo Max Editado',
      minimum_quantity: String(MAX_QUANTITY),
      cost_price: String(MAX_AMOUNT),
      sale_price: String(MAX_AMOUNT)
    })
    assert.equal(updated.minimum_quantity, MAX_QUANTITY)
    assert.equal(updated.cost_price, MAX_AMOUNT)
    assert.equal(updated.sale_price, MAX_AMOUNT)

    const exit = registerExit(created.id, MAX_QUANTITY)
    assert.equal(exit.product.quantity, 0)

    const entry = registerEntry(created.id, MAX_QUANTITY)
    assert.equal(entry.product.quantity, MAX_QUANTITY)
  })

  it('rechaza el tope + 1 en cantidad, minimo, costo y precio en createProduct sin tocar la BD', () => {
    const cases = [
      {
        field: 'quantity',
        value: MAX_QUANTITY + 1,
        label: 'La cantidad inicial',
        max: MAX_QUANTITY
      },
      {
        field: 'minimum_quantity',
        value: MAX_QUANTITY + 1,
        label: 'La cantidad mínima',
        max: MAX_QUANTITY
      },
      { field: 'cost_price', value: MAX_AMOUNT + 1, label: 'El costo de compra', max: MAX_AMOUNT },
      { field: 'sale_price', value: MAX_AMOUNT + 1, label: 'El precio de venta', max: MAX_AMOUNT }
    ]

    for (const { field, value, label, max } of cases) {
      for (const badValue of [value, String(value)]) {
        assert.throws(() => createProduct({ name: 'Jeringa', [field]: badValue }), {
          name: 'ValidationError',
          message: `${label} no puede superar ${max}.`
        })
      }
    }

    assert.equal(getAllProducts().length, 0)
  })

  it('rechaza el tope + 1 en minimo, costo y precio en updateProduct sin modificar el producto', () => {
    const product = createProduct({
      name: 'Alcohol',
      quantity: 10,
      minimum_quantity: 2,
      cost_price: 500,
      sale_price: 1000
    })

    const cases = [
      {
        field: 'minimum_quantity',
        value: MAX_QUANTITY + 1,
        label: 'La cantidad mínima',
        max: MAX_QUANTITY
      },
      { field: 'cost_price', value: MAX_AMOUNT + 1, label: 'El costo de compra', max: MAX_AMOUNT },
      { field: 'sale_price', value: MAX_AMOUNT + 1, label: 'El precio de venta', max: MAX_AMOUNT }
    ]

    for (const { field, value, label, max } of cases) {
      assert.throws(() => updateProduct(product.id, { name: 'Alcohol', [field]: value }), {
        name: 'ValidationError',
        message: `${label} no puede superar ${max}.`
      })
    }

    const unchanged = getProductById(product.id)
    assert.equal(unchanged.minimum_quantity, 2)
    assert.equal(unchanged.cost_price, 500)
    assert.equal(unchanged.sale_price, 1000)
  })

  it('rechaza el tope + 1 en registerEntry y registerExit sin modificar producto ni movimientos', () => {
    const product = createProduct({ name: 'Gasas', quantity: 10 })

    assert.throws(() => registerEntry(product.id, MAX_QUANTITY + 1), {
      name: 'ValidationError',
      message: `La cantidad no puede superar ${MAX_QUANTITY}.`
    })
    assert.throws(() => registerExit(product.id, MAX_QUANTITY + 1), {
      name: 'ValidationError',
      message: `La cantidad no puede superar ${MAX_QUANTITY}.`
    })

    assert.equal(getProductById(product.id).quantity, 10)
    assert.equal(getMovementHistoryPage().total, 0)
  })

  it('rechaza una entrada que haria pasar el stock resultante del tope sin cambios en la BD', () => {
    const product = createProduct({ name: 'Suero', quantity: MAX_QUANTITY - 10 })

    assert.throws(() => registerEntry(product.id, 11), {
      name: 'ValidationError',
      message: `El stock resultante (${MAX_QUANTITY + 1}) no puede superar el máximo permitido (${MAX_QUANTITY}).`
    })

    assert.equal(getProductById(product.id).quantity, MAX_QUANTITY - 10)
    assert.equal(getMovementHistoryPage().total, 0)

    // Llegar exactamente al tope si esta permitido; 1 unidad mas vuelve a rechazarse.
    const atCap = registerEntry(product.id, 10)
    assert.equal(atCap.product.quantity, MAX_QUANTITY)
    assert.equal(getMovementHistoryPage().total, 1)

    assert.throws(() => registerEntry(product.id, 1), {
      name: 'ValidationError',
      message: `El stock resultante (${MAX_QUANTITY + 1}) no puede superar el máximo permitido (${MAX_QUANTITY}).`
    })

    assert.equal(getProductById(product.id).quantity, MAX_QUANTITY)
    assert.equal(getMovementHistoryPage().total, 1)
  })
})

describe('inventoryService: unidad y venta suelta (C10)', () => {
  const UNIT_CHANGE_ERROR =
    'No se puede cambiar la unidad: el producto ya tiene existencias o movimientos. Crea un producto nuevo con la unidad correcta.'
  const IN_USE_DELETE_ERROR =
    'No se puede eliminar: el producto está en uso, por ejemplo en un procedimiento frecuente.'

  let tmp

  beforeEach(() => {
    tmp = createTempDb()
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('PRODUCT_UNITS coincide exactamente con los valores de UNIT_OPTIONS en src/utils/units.js', () => {
    assert.deepEqual(PRODUCT_UNITS, ['unidad', 'mL'])
    assert.deepEqual(
      PRODUCT_UNITS,
      UNIT_OPTIONS.map((option) => option.value)
    )
  })

  it('createProduct sin unit ni is_sellable asigna "unidad" y 1 por defecto', () => {
    const product = createProduct({ name: 'Jeringa', quantity: 10, sale_price: 2000 })

    assert.equal(product.unit, 'unidad')
    assert.equal(product.is_sellable, 1)
    assert.equal(product.quantity, 10)
    assert.equal(product.sale_price, 2000)
    assert.equal(getMovementHistoryPage().total, 0)
  })

  it('createProduct acepta "mL" y booleanos/enteros en is_sellable, guardando entero 0 o 1', () => {
    const p1 = createProduct({ name: 'Vitamina C', unit: 'mL', is_sellable: false })
    const p2 = createProduct({ name: 'Suero A', unit: 'mL', is_sellable: 0 })
    const p3 = createProduct({ name: 'Crema A', unit: 'unidad', is_sellable: true })
    const p4 = createProduct({ name: 'Crema B', unit: 'unidad', is_sellable: 1 })

    assert.equal(p1.unit, 'mL')
    assert.strictEqual(p1.is_sellable, 0)
    assert.strictEqual(p2.is_sellable, 0)
    assert.strictEqual(p3.is_sellable, 1)
    assert.strictEqual(p4.is_sellable, 1)
  })

  it('createProduct rechaza unidades invalidas y valores invalidos de is_sellable sin tocar la BD', () => {
    for (const badUnit of ['litros', 'ML', 'ml', '', null, 123]) {
      assert.throws(() => createProduct({ name: 'Producto', unit: badUnit }), ValidationError)
    }

    for (const badSellable of ['1', '0', 'true', 'false', 2, -1, null, '', NaN]) {
      assert.throws(
        () => createProduct({ name: 'Producto', is_sellable: badSellable }),
        ValidationError
      )
    }

    assert.equal(getAllProducts().length, 0)
  })

  it('con is_sellable = 0 o false, sale_price se guarda en 0 al crear y al editar', () => {
    const created = createProduct({
      name: 'Insumo',
      unit: 'mL',
      is_sellable: 0,
      sale_price: 5000
    })
    assert.strictEqual(created.is_sellable, 0)
    assert.equal(created.sale_price, 0)

    // Al editar sin enviar is_sellable, se conserva en 0 y sale_price sigue quedando en 0.
    const keptNonSellable = updateProduct(created.id, {
      name: 'Insumo Editado',
      sale_price: 8000
    })
    assert.equal(keptNonSellable.unit, 'mL')
    assert.strictEqual(keptNonSellable.is_sellable, 0)
    assert.equal(keptNonSellable.sale_price, 0)

    // Al cambiar a vendible, si se puede fijar sale_price.
    const madeSellable = updateProduct(created.id, {
      name: 'Insumo Vendible',
      is_sellable: true,
      sale_price: 4500
    })
    assert.strictEqual(madeSellable.is_sellable, 1)
    assert.equal(madeSellable.sale_price, 4500)

    // Al volver a marcar como no vendible, sale_price vuelve a 0 incluso sin pasarlo o pasando otro monto.
    const backToNonSellable = updateProduct(created.id, {
      name: 'Insumo No Vendible',
      is_sellable: false
    })
    assert.strictEqual(backToNonSellable.is_sellable, 0)
    assert.equal(backToNonSellable.sale_price, 0)
  })

  it('updateProduct conserva unit e is_sellable cuando no se envian y rechaza valores invalidos', () => {
    const product = createProduct({
      name: 'Acido',
      unit: 'mL',
      is_sellable: 0,
      cost_price: 1000
    })

    const updated = updateProduct(product.id, {
      name: 'Acido Hialuronico',
      cost_price: 1200
    })
    assert.equal(updated.unit, 'mL')
    assert.strictEqual(updated.is_sellable, 0)
    assert.equal(updated.cost_price, 1200)

    assert.throws(
      () => updateProduct(product.id, { name: 'Acido', unit: 'litros' }),
      ValidationError
    )
    assert.throws(
      () => updateProduct(product.id, { name: 'Acido', is_sellable: '1' }),
      ValidationError
    )
  })

  it('permite cambiar la unidad solo con cantidad 0 y sin movimientos', () => {
    const product = createProduct({ name: 'Vitamina', quantity: 0, unit: 'unidad' })

    const toMl = updateProduct(product.id, { name: 'Vitamina', unit: 'mL' })
    assert.equal(toMl.unit, 'mL')

    const backToUnidad = updateProduct(product.id, { name: 'Vitamina', unit: 'unidad' })
    assert.equal(backToUnidad.unit, 'unidad')
  })

  it('impide cambiar la unidad con existencias o movimientos, pero permite enviar la misma unidad', () => {
    const withStock = createProduct({ name: 'Con stock', quantity: 5, unit: 'unidad' })

    assert.throws(() => updateProduct(withStock.id, { name: 'Con stock', unit: 'mL' }), {
      name: 'ValidationError',
      message: UNIT_CHANGE_ERROR
    })
    assert.equal(getProductById(withStock.id).unit, 'unidad')

    // Enviar la misma unidad no cuenta como cambio.
    const sameUnitWithStock = updateProduct(withStock.id, {
      name: 'Con stock editado',
      unit: 'unidad'
    })
    assert.equal(sameUnitWithStock.name, 'Con stock editado')
    assert.equal(sameUnitWithStock.unit, 'unidad')

    // Cantidad 0 pero con historial de movimientos tampoco permite cambiar unidad.
    const withMovements = createProduct({ name: 'Con historial', quantity: 0, unit: 'unidad' })
    registerEntry(withMovements.id, 3)
    registerExit(withMovements.id, 3)
    assert.equal(getProductById(withMovements.id).quantity, 0)

    assert.throws(() => updateProduct(withMovements.id, { name: 'Con historial', unit: 'mL' }), {
      name: 'ValidationError',
      message: UNIT_CHANGE_ERROR
    })
    assert.equal(getProductById(withMovements.id).unit, 'unidad')

    const sameUnitWithMovements = updateProduct(withMovements.id, {
      name: 'Con historial editado',
      unit: 'unidad'
    })
    assert.equal(sameUnitWithMovements.name, 'Con historial editado')
    assert.equal(sameUnitWithMovements.unit, 'unidad')
  })

  it('deleteProduct rechaza con ValidationError un producto usado en procedure_template_items', () => {
    const product = createProduct({ name: 'Insumo frecuente', quantity: 0, unit: 'mL' })

    const templateId = tmp.db
      .prepare(
        "INSERT INTO procedure_templates (name, name_key) VALUES ('Sueroterapia', 'sueroterapia')"
      )
      .run().lastInsertRowid
    tmp.db
      .prepare(
        'INSERT INTO procedure_template_items (template_id, product_id, quantity) VALUES (?, ?, ?)'
      )
      .run(templateId, product.id, 10)

    assert.throws(() => deleteProduct(product.id), {
      name: 'ValidationError',
      message: IN_USE_DELETE_ERROR
    })
    assert.equal(getProductById(product.id).name, 'Insumo frecuente')

    // Los mensajes previos de deleteProduct siguen intactos.
    assert.throws(() => deleteProduct(999999), {
      name: 'ValidationError',
      message: 'El producto no existe.'
    })
  })

  it('movimientos incluyen product_unit y productos con stock bajo incluyen unit', () => {
    const mlProduct = createProduct({
      name: 'Vitamina C',
      unit: 'mL',
      quantity: 5,
      minimum_quantity: 10
    })
    const unitProduct = createProduct({
      name: 'Jeringa',
      unit: 'unidad',
      quantity: 2,
      minimum_quantity: 5
    })

    const entry = registerEntry(mlProduct.id, 3)
    const exit = registerExit(unitProduct.id, 1)

    assert.equal(entry.movement.product_unit, 'mL')
    assert.equal(exit.movement.product_unit, 'unidad')

    const byProduct = getMovementsByProduct(mlProduct.id)
    assert.equal(byProduct.length, 1)
    assert.equal(byProduct[0].product_unit, 'mL')

    const page = getMovementHistoryPage()
    const unitByProductId = Object.fromEntries(
      page.items.map((item) => [item.product_id, item.product_unit])
    )
    assert.equal(unitByProductId[mlProduct.id], 'mL')
    assert.equal(unitByProductId[unitProduct.id], 'unidad')

    const recentRepo = movementRepository.findRecent(10)
    assert.equal(recentRepo.find((m) => m.product_id === mlProduct.id).product_unit, 'mL')
    assert.equal(recentRepo.find((m) => m.product_id === unitProduct.id).product_unit, 'unidad')

    const recentDashboard = dashboardService.getRecentMovements()
    assert.equal(recentDashboard.find((m) => m.product_name === 'Vitamina C').product_unit, 'mL')
    assert.equal(recentDashboard.find((m) => m.product_name === 'Jeringa').product_unit, 'unidad')

    const lowStock = dashboardService.getLowStockProducts()
    assert.deepEqual(lowStock, [
      { id: unitProduct.id, name: 'Jeringa', quantity: 1, minimum_quantity: 5, unit: 'unidad' },
      { id: mlProduct.id, name: 'Vitamina C', quantity: 8, minimum_quantity: 10, unit: 'mL' }
    ])
  })
})
