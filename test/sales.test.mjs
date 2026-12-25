import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  ValidationError as SharedValidationError,
  isIsoDate
} from '../backend/shared/validation.js'
import * as productRepository from '../backend/modules/inventory/productRepository.js'
import * as movementRepository from '../backend/modules/inventory/movementRepository.js'
import {
  ValidationError,
  cancelSale,
  createSale,
  getSalesPage,
  getSaleItems,
  getSummary,
  getTopProducts
} from '../backend/modules/sales/salesService.js'
import { createTempDb } from './helpers/tempDb.mjs'

function seedProduct({
  name,
  category = 'General',
  quantity = 10,
  minimum_quantity = 2,
  cost_price = 1000,
  sale_price = 2500
}) {
  return productRepository.insert({
    name,
    category,
    quantity,
    minimum_quantity,
    cost_price,
    sale_price
  })
}

// Instantanea comparable del estado relevante en BD (excluye updated_at de products
// para poder comparar estado antes/despues tras restaurar stock al anular).
function snapshotDbState(db) {
  return {
    products: db
      .prepare('SELECT id, name, quantity, cost_price, sale_price FROM products ORDER BY id ASC')
      .all(),
    movements: db
      .prepare('SELECT id, product_id, type, quantity, created_at FROM movements ORDER BY id ASC')
      .all(),
    sales: db.prepare('SELECT id, sale_date, created_at FROM sales ORDER BY id ASC').all(),
    saleItems: db
      .prepare(
        'SELECT id, sale_id, product_id, movement_id, quantity, unit_price, unit_cost FROM sale_items ORDER BY id ASC'
      )
      .all()
  }
}

describe('salesService: ValidationError compartido', () => {
  it('re-exporta el mismo ValidationError de backend/shared/validation.js', () => {
    assert.equal(ValidationError, SharedValidationError)
  })
})

describe('salesService: createSale y atomicidad', () => {
  let tmp

  beforeEach(() => {
    tmp = createTempDb()
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('una venta de 2 lineas descuenta stock, crea 2 salidas vinculadas y guarda snapshot de costo', () => {
    const p1 = seedProduct({ name: 'Jeringa', quantity: 10, cost_price: 500, sale_price: 1500 })
    const p2 = seedProduct({ name: 'Guantes', quantity: 8, cost_price: 2000, sale_price: 5000 })

    const { sale, items } = createSale({
      sale_date: '2026-05-10',
      items: [
        { product_id: p1.id, quantity: 3, unit_price: 1600 },
        { product_id: p2.id, quantity: '2', unit_price: '4800' }
      ]
    })

    assert.equal(sale.sale_date, '2026-05-10')
    assert.equal(items.length, 2)
    assert.equal(items[0].unit_cost, 500)
    assert.equal(items[0].unit_price, 1600)
    assert.equal(items[1].unit_cost, 2000)
    assert.equal(items[1].unit_price, 4800)

    assert.equal(productRepository.findById(p1.id).quantity, 7)
    assert.equal(productRepository.findById(p2.id).quantity, 6)

    const movements = movementRepository.findPage({ limit: 50, offset: 0 })
    assert.equal(movements.length, 2)
    const movById = new Map(movements.map((m) => [m.id, m]))
    assert.equal(movById.get(items[0].movement_id).type, 'EXIT')
    assert.equal(movById.get(items[0].movement_id).quantity, 3)
    assert.equal(movById.get(items[0].movement_id).product_id, p1.id)
    assert.equal(movById.get(items[1].movement_id).type, 'EXIT')
    assert.equal(movById.get(items[1].movement_id).quantity, 2)
    assert.equal(movById.get(items[1].movement_id).product_id, p2.id)

    const salesPage = getSalesPage()
    assert.equal(salesPage.total, 1)
    assert.equal(salesPage.items.length, 1)
    assert.equal(salesPage.items[0].item_count, 2)
    assert.equal(salesPage.items[0].total, 3 * 1600 + 2 * 4800)
    assert.equal(getSaleItems(sale.id).length, 2)

    // Cambiar cost_price del producto despues no altera unit_cost historico.
    productRepository.update(p1.id, {
      name: p1.name,
      category: p1.category,
      quantity: 7,
      minimum_quantity: p1.minimum_quantity,
      cost_price: 9999,
      sale_price: p1.sale_price
    })
    assert.equal(getSaleItems(sale.id)[0].unit_cost, 500)
  })

  it('si la 2a linea no tiene stock suficiente, toda la venta se revierte sin cambiar BD', () => {
    const p1 = seedProduct({ name: 'Algodon', quantity: 10, cost_price: 1000, sale_price: 2000 })
    const p2 = seedProduct({ name: 'Alcohol', quantity: 2, cost_price: 3000, sale_price: 6000 })
    movementRepository.insert({ product_id: p1.id, type: 'ENTRY', quantity: 10 })

    const before = snapshotDbState(tmp.db)

    assert.throws(
      () =>
        createSale({
          sale_date: '2026-05-10',
          items: [
            { product_id: p1.id, quantity: 4, unit_price: 2000 },
            { product_id: p2.id, quantity: 5, unit_price: 6000 }
          ]
        }),
      (err) => err instanceof ValidationError && /No hay stock suficiente/.test(err.message)
    )

    assert.deepEqual(snapshotDbState(tmp.db), before)
  })

  it('si la 2a linea falla por producto inexistente o entero invalido, toda la venta se revierte', () => {
    const p1 = seedProduct({ name: 'Gasa', quantity: 10, cost_price: 1000, sale_price: 2000 })
    const p2 = seedProduct({ name: 'Vendas', quantity: 10, cost_price: 1000, sale_price: 2000 })

    const before = snapshotDbState(tmp.db)

    assert.throws(
      () =>
        createSale({
          sale_date: '2026-05-10',
          items: [
            { product_id: p1.id, quantity: 2, unit_price: 2000 },
            { product_id: 99999, quantity: 1, unit_price: 2000 }
          ]
        }),
      ValidationError
    )
    assert.deepEqual(snapshotDbState(tmp.db), before)

    assert.throws(
      () =>
        createSale({
          sale_date: '2026-05-10',
          items: [
            { product_id: p1.id, quantity: 2, unit_price: 2000 },
            { product_id: p2.id, quantity: 1.5, unit_price: 2000 }
          ]
        }),
      ValidationError
    )
    assert.deepEqual(snapshotDbState(tmp.db), before)
  })

  it('una venta con el mismo producto en dos lineas descuenta el total y revierte si la suma supera el stock', () => {
    const p1 = seedProduct({ name: 'Suero', quantity: 10, cost_price: 4000, sale_price: 8000 })

    const { items } = createSale({
      sale_date: '2026-05-11',
      items: [
        { product_id: p1.id, quantity: 3, unit_price: 8000 },
        { product_id: p1.id, quantity: 4, unit_price: 7500 }
      ]
    })

    assert.equal(items.length, 2)
    assert.equal(productRepository.findById(p1.id).quantity, 3)
    assert.equal(movementRepository.findByProductId(p1.id).length, 2)

    // Quedan 3: pedir 2 + 2 = 4 debe fallar y dejar el stock en 3 sin nuevos registros.
    const beforeOverflow = snapshotDbState(tmp.db)
    assert.throws(
      () =>
        createSale({
          sale_date: '2026-05-11',
          items: [
            { product_id: p1.id, quantity: 2, unit_price: 8000 },
            { product_id: p1.id, quantity: 2, unit_price: 8000 }
          ]
        }),
      (err) => err instanceof ValidationError && /No hay stock suficiente/.test(err.message)
    )
    assert.deepEqual(snapshotDbState(tmp.db), beforeOverflow)
  })

  it('acepta precio de venta 0 y usa fecha local valida por defecto cuando sale_date viene vacia', () => {
    const p1 = seedProduct({ name: 'Muestra', quantity: 5, cost_price: 1000, sale_price: 0 })

    const { sale, items } = createSale({
      items: [{ product_id: p1.id, quantity: 1, unit_price: 0 }]
    })

    assert.equal(isIsoDate(sale.sale_date), true)
    assert.equal(items[0].unit_price, 0)
    assert.equal(productRepository.findById(p1.id).quantity, 4)

    const { sale: saleFromEmpty } = createSale({
      sale_date: '',
      items: [{ product_id: p1.id, quantity: 1, unit_price: '0' }]
    })
    assert.equal(isIsoDate(saleFromEmpty.sale_date), true)
  })
})

describe('salesService: cancelSale', () => {
  let tmp

  beforeEach(() => {
    tmp = createTempDb()
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('anular la venta restaura el stock y borra sus movimientos sin tocar el resto del historial', () => {
    const p1 = seedProduct({ name: 'Crema', quantity: 10, cost_price: 5000, sale_price: 12000 })
    const p2 = seedProduct({ name: 'Gel', quantity: 6, cost_price: 3000, sale_price: 7000 })

    // Historial previo que debe permanecer intacto: un movimiento manual y otra venta.
    movementRepository.insert({ product_id: p1.id, type: 'ENTRY', quantity: 10 })
    const keptSale = createSale({
      sale_date: '2026-05-01',
      items: [{ product_id: p1.id, quantity: 1, unit_price: 12000 }]
    })

    const beforeTargetSale = snapshotDbState(tmp.db)

    const targetSale = createSale({
      sale_date: '2026-05-02',
      items: [
        { product_id: p1.id, quantity: 3, unit_price: 12000 },
        { product_id: p2.id, quantity: 2, unit_price: 7000 }
      ]
    })

    assert.equal(productRepository.findById(p1.id).quantity, 6)
    assert.equal(productRepository.findById(p2.id).quantity, 4)
    assert.equal(movementRepository.countAll(), 4)
    assert.equal(getSalesPage().total, 2)

    const result = cancelSale(targetSale.sale.id)
    assert.equal(result, true)

    assert.deepEqual(snapshotDbState(tmp.db), beforeTargetSale)
    assert.equal(getSaleItems(keptSale.sale.id).length, 1)
    assert.equal(getSaleItems(targetSale.sale.id).length, 0)
  })

  it('anular una venta con el mismo producto en dos lineas restaura la suma y borra ambos movimientos', () => {
    const p1 = seedProduct({ name: 'Ampolla', quantity: 12, cost_price: 1500, sale_price: 4000 })
    const before = snapshotDbState(tmp.db)

    const { sale } = createSale({
      sale_date: '2026-05-03',
      items: [
        { product_id: p1.id, quantity: 3, unit_price: 4000 },
        { product_id: p1.id, quantity: 5, unit_price: 3800 }
      ]
    })
    assert.equal(productRepository.findById(p1.id).quantity, 4)

    cancelSale(sale.id)
    assert.deepEqual(snapshotDbState(tmp.db), before)
  })

  it('rechaza anular una venta inexistente o ya anulada sin alterar la BD', () => {
    const p1 = seedProduct({ name: 'Jabón', quantity: 5, cost_price: 1000, sale_price: 2000 })
    const { sale } = createSale({
      sale_date: '2026-05-04',
      items: [{ product_id: p1.id, quantity: 2, unit_price: 2000 }]
    })

    cancelSale(sale.id)
    const afterCancel = snapshotDbState(tmp.db)

    assert.throws(() => cancelSale(sale.id), {
      name: 'ValidationError',
      message: 'La venta no existe.'
    })
    assert.throws(() => cancelSale(99999), {
      name: 'ValidationError',
      message: 'La venta no existe.'
    })
    assert.deepEqual(snapshotDbState(tmp.db), afterCancel)
  })
})

describe('salesService: validaciones de enteros y fechas en createSale', () => {
  let tmp
  let product

  beforeEach(() => {
    tmp = createTempDb()
    product = seedProduct({ name: 'Protector', quantity: 20, cost_price: 10000, sale_price: 25000 })
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('rechaza payload vacio o lista de productos vacia', () => {
    assert.throws(() => createSale(), ValidationError)
    assert.throws(() => createSale(null), ValidationError)
    assert.throws(() => createSale({ sale_date: '2026-05-01', items: [] }), ValidationError)
  })

  it('rechaza cantidades decimales, vacias, nulas, booleanas, cero o negativas', () => {
    const before = snapshotDbState(tmp.db)

    for (const badQty of [1.5, '1.5', '', null, undefined, true, 0, -2, NaN]) {
      assert.throws(
        () =>
          createSale({
            sale_date: '2026-05-01',
            items: [{ product_id: product.id, quantity: badQty, unit_price: 25000 }]
          }),
        ValidationError,
        `debe rechazar quantity=${String(badQty)}`
      )
    }

    assert.deepEqual(snapshotDbState(tmp.db), before)
  })

  it('rechaza precios decimales, vacios, nulos, booleanos o negativos', () => {
    const before = snapshotDbState(tmp.db)

    for (const badPrice of [1.5, '2500.5', '', null, undefined, false, -1, NaN]) {
      assert.throws(
        () =>
          createSale({
            sale_date: '2026-05-01',
            items: [{ product_id: product.id, quantity: 1, unit_price: badPrice }]
          }),
        ValidationError,
        `debe rechazar unit_price=${String(badPrice)}`
      )
    }

    assert.deepEqual(snapshotDbState(tmp.db), before)
  })

  it('rechaza fechas no ISO o de calendario imposibles y acepta fechas ISO validas', () => {
    const before = snapshotDbState(tmp.db)

    for (const badDate of [
      '2026-13-01',
      '2026-02-29',
      '2026-04-31',
      '1 dic',
      '2026/05/01',
      '01-05-2026',
      '2026-05-01T12:00:00Z',
      '   ',
      20260501
    ]) {
      assert.throws(
        () =>
          createSale({
            sale_date: badDate,
            items: [{ product_id: product.id, quantity: 1, unit_price: 25000 }]
          }),
        ValidationError,
        `debe rechazar sale_date=${String(badDate)}`
      )
    }

    assert.deepEqual(snapshotDbState(tmp.db), before)

    // Ano bisiesto valido y fecha futura valida se aceptan.
    const leap = createSale({
      sale_date: '2024-02-29',
      items: [{ product_id: product.id, quantity: 1, unit_price: 25000 }]
    })
    assert.equal(leap.sale.sale_date, '2024-02-29')

    const future = createSale({
      sale_date: '2030-01-15',
      items: [{ product_id: product.id, quantity: 1, unit_price: 25000 }]
    })
    assert.equal(future.sale.sale_date, '2030-01-15')
  })
})

describe('salesService: reportes (getSummary y getTopProducts) y filtros', () => {
  let tmp

  beforeEach(() => {
    tmp = createTempDb()
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('getSummary devuelve ceros sin ventas y suma correctamente con y sin rango de fechas', () => {
    assert.deepEqual(getSummary(), {
      sales_count: 0,
      revenue: 0,
      cost: 0,
      profit: 0,
      missing_cost_count: 0
    })

    const p1 = seedProduct({ name: 'A', quantity: 20, cost_price: 1000, sale_price: 3000 })
    const p2 = seedProduct({ name: 'B', quantity: 20, cost_price: 5000, sale_price: 8000 })

    // Venta 1 (2026-04-10): 2 lineas -> rev = 2*3000 + 1*8000 = 14000, cost = 2*1000 + 1*5000 = 7000, profit = 7000
    createSale({
      sale_date: '2026-04-10',
      items: [
        { product_id: p1.id, quantity: 2, unit_price: 3000 },
        { product_id: p2.id, quantity: 1, unit_price: 8000 }
      ]
    })

    // Venta 2 (2026-04-20): 1 linea -> rev = 3*2500 = 7500, cost = 3*1000 = 3000, profit = 4500
    createSale({
      sale_date: '2026-04-20',
      items: [{ product_id: p1.id, quantity: 3, unit_price: 2500 }]
    })

    // Venta 3 (2026-05-05): 1 linea -> rev = 2*9000 = 18000, cost = 2*5000 = 10000, profit = 8000
    createSale({
      sale_date: '2026-05-05',
      items: [{ product_id: p2.id, quantity: 2, unit_price: 9000 }]
    })

    assert.deepEqual(getSummary(), {
      sales_count: 3,
      revenue: 39500,
      cost: 20000,
      profit: 19500,
      missing_cost_count: 0
    })

    // Cadena vacia equivale a sin limite.
    assert.deepEqual(getSummary({ from: '', to: '' }), {
      sales_count: 3,
      revenue: 39500,
      cost: 20000,
      profit: 19500,
      missing_cost_count: 0
    })

    // Rango de abril: ventas 1 y 2.
    assert.deepEqual(getSummary({ from: '2026-04-01', to: '2026-04-30' }), {
      sales_count: 2,
      revenue: 21500,
      cost: 10000,
      profit: 11500,
      missing_cost_count: 0
    })

    // Un solo dia (from === to): solo venta 2.
    assert.deepEqual(getSummary({ from: '2026-04-20', to: '2026-04-20' }), {
      sales_count: 1,
      revenue: 7500,
      cost: 3000,
      profit: 4500,
      missing_cost_count: 0
    })

    // Solo from: ventas 2 y 3.
    assert.deepEqual(getSummary({ from: '2026-04-20' }), {
      sales_count: 2,
      revenue: 25500,
      cost: 13000,
      profit: 12500,
      missing_cost_count: 0
    })

    // Solo to: venta 1.
    assert.deepEqual(getSummary({ to: '2026-04-15' }), {
      sales_count: 1,
      revenue: 14000,
      cost: 7000,
      profit: 7000,
      missing_cost_count: 0
    })
  })

  it('rechaza fechas invalidas y from > to en getSummary y getTopProducts', () => {
    const invalidCases = [
      { from: '2026-05-10', to: '2026-05-01' },
      { from: '2026-13-01' },
      { to: '2026-13-01' },
      { from: '1 dic' },
      { to: '1 dic' },
      { from: '2026-02-29', to: '2026-03-01' },
      { from: '   ' }
    ]

    for (const filters of invalidCases) {
      assert.throws(() => getSummary(filters), ValidationError, JSON.stringify(filters))
      assert.throws(() => getTopProducts(filters), ValidationError, JSON.stringify(filters))
    }
  })

  it('getTopProducts ordena por cada metrica, evita division por cero en margin y tolera claves de prototipo', () => {
    // pQty: mas unidades (10), rev 10000, cost 9000, profit 1000, margin 0.1
    const pQty = seedProduct({
      name: 'MasVendido',
      quantity: 50,
      cost_price: 900,
      sale_price: 1000
    })
    // pRev: mas ingresos (5 * 6000 = 30000), cost 24000, profit 6000, margin 0.2
    const pRev = seedProduct({
      name: 'MasIngresos',
      quantity: 50,
      cost_price: 4800,
      sale_price: 6000
    })
    // pProfit: mas ganancia (3 * (5000-2000) = 9000), rev 15000, margin 0.6
    const pProfit = seedProduct({
      name: 'MasGanancia',
      quantity: 50,
      cost_price: 2000,
      sale_price: 5000
    })
    // pMargin: mayor margen (1 * (10000-1000) = 9000? mejor 1*(5000-500)=4500, rev 5000, margin 0.9)
    const pMargin = seedProduct({
      name: 'MayorMargen',
      quantity: 50,
      cost_price: 500,
      sale_price: 5000
    })
    // pFree: precio 0 -> margin 0 (sin NaN/null)
    const pFree = seedProduct({ name: 'Cortesia', quantity: 50, cost_price: 500, sale_price: 0 })

    createSale({
      sale_date: '2026-06-01',
      items: [
        { product_id: pQty.id, quantity: 10, unit_price: 1000 },
        { product_id: pRev.id, quantity: 5, unit_price: 6000 },
        { product_id: pProfit.id, quantity: 3, unit_price: 5000 },
        { product_id: pMargin.id, quantity: 1, unit_price: 5000 },
        { product_id: pFree.id, quantity: 2, unit_price: 0 }
      ]
    })

    assert.equal(getTopProducts({ metric: 'quantity' })[0].product_id, pQty.id)
    assert.equal(getTopProducts({ metric: 'revenue' })[0].product_id, pRev.id)
    assert.equal(getTopProducts({ metric: 'profit' })[0].product_id, pProfit.id)

    const byMargin = getTopProducts({ metric: 'margin' })
    assert.equal(byMargin[0].product_id, pMargin.id)
    const freeRow = byMargin.find((row) => row.product_id === pFree.id)
    assert.equal(freeRow.margin, 0)

    // Clave de prototipo no rompe el SQL y cae en orden por quantity.
    assert.equal(getTopProducts({ metric: 'toString' })[0].product_id, pQty.id)
  })

  it('getTopProducts aplica limit por defecto 10, acepta enteros 1..100 y rechaza fuera de rango o no enteros', () => {
    const items = []
    for (let i = 1; i <= 12; i += 1) {
      const p = seedProduct({ name: `Prod ${i}`, quantity: 50, cost_price: 100, sale_price: 200 })
      items.push({ product_id: p.id, quantity: i, unit_price: 200 })
    }
    createSale({ sale_date: '2026-06-10', items })

    // Por defecto devuelve 10.
    assert.equal(getTopProducts().length, 10)
    // Acepta extremos 1, 100 y cadena entera '3'.
    assert.equal(getTopProducts({ limit: 1 }).length, 1)
    assert.equal(getTopProducts({ limit: '3' }).length, 3)
    assert.equal(getTopProducts({ limit: 100 }).length, 12)

    // Rechaza -1 (en SQLite significaria sin limite), 0, 101, decimales, vacio, null.
    for (const badLimit of [-1, 0, 101, 1.5, '1.5', '', null, true, NaN]) {
      assert.throws(
        () => getTopProducts({ limit: badLimit }),
        ValidationError,
        `debe rechazar limit=${String(badLimit)}`
      )
    }
  })
})

describe('salesService: topes de cantidades y montos (N5)', () => {
  const MAX_QUANTITY = 1_000_000
  const MAX_AMOUNT = 1_000_000_000
  let tmp

  beforeEach(() => {
    tmp = createTempDb()
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('acepta exactamente los topes de cantidad y precio y calcula getSummary sin desbordamiento', () => {
    const product = seedProduct({
      name: 'Equipo',
      quantity: MAX_QUANTITY,
      cost_price: MAX_AMOUNT,
      sale_price: MAX_AMOUNT
    })

    const { items } = createSale({
      sale_date: '2026-06-15',
      items: [{ product_id: product.id, quantity: MAX_QUANTITY, unit_price: MAX_AMOUNT }]
    })

    assert.equal(items[0].quantity, MAX_QUANTITY)
    assert.equal(items[0].unit_price, MAX_AMOUNT)
    assert.equal(productRepository.findById(product.id).quantity, 0)

    const summary = getSummary({ from: '2026-06-15', to: '2026-06-15' })
    assert.deepEqual(summary, {
      sales_count: 1,
      revenue: MAX_QUANTITY * MAX_AMOUNT,
      cost: MAX_QUANTITY * MAX_AMOUNT,
      profit: 0,
      missing_cost_count: 0
    })
  })

  it('rechaza el tope + 1 en cantidad y precio en createSale sin cambios en la BD', () => {
    const product = seedProduct({
      name: 'Protector',
      quantity: MAX_QUANTITY,
      cost_price: 1000,
      sale_price: 2000
    })

    const before = snapshotDbState(tmp.db)

    for (const badQty of [MAX_QUANTITY + 1, String(MAX_QUANTITY + 1)]) {
      assert.throws(
        () =>
          createSale({
            sale_date: '2026-06-15',
            items: [{ product_id: product.id, quantity: badQty, unit_price: 2000 }]
          }),
        {
          name: 'ValidationError',
          message: `La cantidad de "Protector" no puede superar ${MAX_QUANTITY}.`
        }
      )
    }

    for (const badPrice of [MAX_AMOUNT + 1, String(MAX_AMOUNT + 1)]) {
      assert.throws(
        () =>
          createSale({
            sale_date: '2026-06-15',
            items: [{ product_id: product.id, quantity: 1, unit_price: badPrice }]
          }),
        {
          name: 'ValidationError',
          message: `El precio de venta de "Protector" no puede superar ${MAX_AMOUNT}.`
        }
      )
    }

    assert.deepEqual(snapshotDbState(tmp.db), before)
  })

  it('si la 2a linea supera el tope de cantidad o precio, toda la venta se revierte sin cambiar la BD', () => {
    const p1 = seedProduct({ name: 'Gasa', quantity: 10, cost_price: 1000, sale_price: 2000 })
    const p2 = seedProduct({ name: 'Vendas', quantity: 10, cost_price: 1000, sale_price: 2000 })

    const before = snapshotDbState(tmp.db)

    assert.throws(
      () =>
        createSale({
          sale_date: '2026-06-15',
          items: [
            { product_id: p1.id, quantity: 2, unit_price: 2000 },
            { product_id: p2.id, quantity: MAX_QUANTITY + 1, unit_price: 2000 }
          ]
        }),
      ValidationError
    )
    assert.deepEqual(snapshotDbState(tmp.db), before)

    assert.throws(
      () =>
        createSale({
          sale_date: '2026-06-15',
          items: [
            { product_id: p1.id, quantity: 2, unit_price: 2000 },
            { product_id: p2.id, quantity: 1, unit_price: MAX_AMOUNT + 1 }
          ]
        }),
      ValidationError
    )
    assert.deepEqual(snapshotDbState(tmp.db), before)
  })
})

describe('salesService: ventas directas v0.2.0 (is_sellable, product_unit y missing_cost_count)', () => {
  let tmp

  beforeEach(() => {
    tmp = createTempDb()
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('rechaza un producto con is_sellable = 0 con el mensaje literal y revierte la venta completa', () => {
    const sellable = seedProduct({
      name: 'Crema facial',
      quantity: 10,
      cost_price: 5000,
      sale_price: 12000
    })
    const supply = seedProduct({
      name: 'Vitamina C (mL)',
      quantity: 30,
      cost_price: 1167,
      sale_price: 0
    })
    tmp.db.prepare('UPDATE products SET is_sellable = 0 WHERE id = ?').run(supply.id)

    const before = snapshotDbState(tmp.db)

    // Venta de 1 linea con producto no vendible.
    assert.throws(
      () =>
        createSale({
          sale_date: '2026-07-01',
          items: [{ product_id: supply.id, quantity: 5, unit_price: 2000 }]
        }),
      {
        name: 'ValidationError',
        message:
          '"Vitamina C (mL)" no se vende suelto. Regístralo en un procedimiento o cambia esta opción en Productos.'
      }
    )
    assert.deepEqual(snapshotDbState(tmp.db), before)

    // Venta de 2 lineas con el no vendible en la segunda: se revierte entera (stock, movimientos y venta).
    assert.throws(
      () =>
        createSale({
          sale_date: '2026-07-01',
          items: [
            { product_id: sellable.id, quantity: 2, unit_price: 12000 },
            { product_id: supply.id, quantity: 5, unit_price: 2000 }
          ]
        }),
      {
        name: 'ValidationError',
        message:
          '"Vitamina C (mL)" no se vende suelto. Regístralo en un procedimiento o cambia esta opción en Productos.'
      }
    )
    assert.deepEqual(snapshotDbState(tmp.db), before)
  })

  it('una venta antigua de un producto que despues paso a is_sellable = 0 se puede consultar y anular', () => {
    const product = seedProduct({
      name: 'Suero hidratante',
      quantity: 10,
      cost_price: 4000,
      sale_price: 9000
    })
    const beforeSale = snapshotDbState(tmp.db)

    const { sale } = createSale({
      sale_date: '2026-07-02',
      items: [{ product_id: product.id, quantity: 3, unit_price: 9000 }]
    })

    // El producto deja de venderse suelto despues de la venta.
    tmp.db.prepare('UPDATE products SET is_sellable = 0 WHERE id = ?').run(product.id)

    // Consultar la venta y sus lineas sigue funcionando.
    const page = getSalesPage()
    assert.equal(page.total, 1)
    assert.equal(page.items[0].id, sale.id)
    const items = getSaleItems(sale.id)
    assert.equal(items.length, 1)
    assert.equal(items[0].quantity, 3)

    // Anular restaura el stock y borra venta y movimiento.
    assert.equal(cancelSale(sale.id), true)
    assert.deepEqual(snapshotDbState(tmp.db), beforeSale)
  })

  it('las lineas de venta incluyen product_unit tanto al crear como al consultar', () => {
    const pUnidad = seedProduct({
      name: 'Protector solar',
      quantity: 10,
      cost_price: 8000,
      sale_price: 20000
    })
    const pMl = seedProduct({
      name: 'Acido hialuronico',
      quantity: 50,
      cost_price: 1500,
      sale_price: 4000
    })
    tmp.db.prepare("UPDATE products SET unit = 'mL' WHERE id = ?").run(pMl.id)

    const { sale, items } = createSale({
      sale_date: '2026-07-03',
      items: [
        { product_id: pUnidad.id, quantity: 1, unit_price: 20000 },
        { product_id: pMl.id, quantity: 10, unit_price: 4000 }
      ]
    })

    assert.equal(items[0].product_unit, 'unidad')
    assert.equal(items[1].product_unit, 'mL')

    const queriedItems = getSaleItems(sale.id)
    assert.equal(queriedItems[0].product_unit, 'unidad')
    assert.equal(queriedItems[1].product_unit, 'mL')
  })

  it('getTopProducts devuelve product_unit de cada producto vendido', () => {
    const pUnidad = seedProduct({
      name: 'Gasa estéril',
      quantity: 20,
      cost_price: 500,
      sale_price: 2000
    })
    const pMl = seedProduct({
      name: 'Solución fisiológica',
      quantity: 50,
      cost_price: 100,
      sale_price: 500
    })
    tmp.db.prepare("UPDATE products SET unit = 'mL' WHERE id = ?").run(pMl.id)

    createSale({
      sale_date: '2026-07-04',
      items: [
        { product_id: pUnidad.id, quantity: 4, unit_price: 2000 },
        { product_id: pMl.id, quantity: 30, unit_price: 500 }
      ]
    })

    const byProduct = new Map(
      getTopProducts({ metric: 'quantity' }).map((row) => [row.product_id, row])
    )
    assert.equal(byProduct.get(pUnidad.id).product_unit, 'unidad')
    assert.equal(byProduct.get(pMl.id).product_unit, 'mL')
    assert.equal(byProduct.get(pMl.id).quantity_sold, 30)
    assert.equal(byProduct.get(pMl.id).revenue, 15000)
  })

  it('getSummary cuenta missing_cost_count por ventas (no por lineas) y respeta from/to', () => {
    // Sin ventas vale 0, no null.
    const emptySummary = getSummary()
    assert.strictEqual(emptySummary.missing_cost_count, 0)

    const pWithCost = seedProduct({
      name: 'ConCosto',
      quantity: 20,
      cost_price: 2000,
      sale_price: 5000
    })
    const pNoCost1 = seedProduct({
      name: 'SinCosto1',
      quantity: 20,
      cost_price: 0,
      sale_price: 3000
    })
    const pNoCost2 = seedProduct({
      name: 'SinCosto2',
      quantity: 20,
      cost_price: 0,
      sale_price: 4000
    })

    // Venta 1 (2026-07-01): 2 lineas, ambas sin costo -> cuenta 1 sola vez.
    createSale({
      sale_date: '2026-07-01',
      items: [
        { product_id: pNoCost1.id, quantity: 1, unit_price: 3000 },
        { product_id: pNoCost2.id, quantity: 2, unit_price: 4000 }
      ]
    })

    // Venta 2 (2026-07-10): 2 lineas, solo una sin costo -> cuenta 1 vez.
    createSale({
      sale_date: '2026-07-10',
      items: [
        { product_id: pWithCost.id, quantity: 1, unit_price: 5000 },
        { product_id: pNoCost1.id, quantity: 1, unit_price: 3000 }
      ]
    })

    // Venta 3 (2026-07-20): todas las lineas con costo -> no suma a missing_cost_count.
    createSale({
      sale_date: '2026-07-20',
      items: [{ product_id: pWithCost.id, quantity: 2, unit_price: 5000 }]
    })

    // Total general: 3 ventas, 2 con costo faltante (ventas 1 y 2).
    assert.deepEqual(getSummary(), {
      sales_count: 3,
      revenue: 29000,
      cost: 6000,
      profit: 23000,
      missing_cost_count: 2
    })

    // Solo venta 1 (2 lineas sin costo -> missing_cost_count = 1).
    assert.deepEqual(getSummary({ from: '2026-07-01', to: '2026-07-05' }), {
      sales_count: 1,
      revenue: 11000,
      cost: 0,
      profit: 11000,
      missing_cost_count: 1
    })

    // Solo venta 3 (sin costos faltantes -> missing_cost_count = 0).
    assert.deepEqual(getSummary({ from: '2026-07-15', to: '2026-07-31' }), {
      sales_count: 1,
      revenue: 10000,
      cost: 4000,
      profit: 6000,
      missing_cost_count: 0
    })

    // Rango sin ventas -> missing_cost_count = 0 (no null).
    const outOfRange = getSummary({ from: '2026-08-01', to: '2026-08-31' })
    assert.deepEqual(outOfRange, {
      sales_count: 0,
      revenue: 0,
      cost: 0,
      profit: 0,
      missing_cost_count: 0
    })
    assert.strictEqual(outOfRange.missing_cost_count, 0)

    // Actualizar cost_price del producto despues no cambia missing_cost_count historico.
    productRepository.update(pNoCost1.id, {
      name: pNoCost1.name,
      category: pNoCost1.category,
      quantity: productRepository.findById(pNoCost1.id).quantity,
      minimum_quantity: pNoCost1.minimum_quantity,
      cost_price: 1500,
      sale_price: pNoCost1.sale_price
    })
    assert.equal(getSummary().missing_cost_count, 2)
  })
})
