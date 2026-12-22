import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ValidationError } from '../backend/shared/validation.js'
import {
  createProduct,
  getMovementHistory,
  getMovementHistoryPage,
  registerEntry
} from '../backend/modules/inventory/inventoryService.js'
import { createSale, getAllSales, getSalesPage } from '../backend/modules/sales/salesService.js'
import { createTempDb } from './helpers/tempDb.mjs'

describe('Paginacion de movimientos: inventoryService.getMovementHistoryPage (C6)', () => {
  let tmp

  beforeEach(() => {
    tmp = createTempDb()
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('devuelve pagina vacia con valores por defecto (limit=50, offset=0) cuando no hay movimientos', () => {
    assert.deepEqual(getMovementHistoryPage(), {
      items: [],
      total: 0,
      limit: 50,
      offset: 0
    })
    assert.deepEqual(getMovementHistoryPage({}), {
      items: [],
      total: 0,
      limit: 50,
      offset: 0
    })
  })

  it('con 120 movimientos, las paginas de 50, 50 y 20 no se solapan, respetan orden estable y total vale 120', () => {
    const product = createProduct({ name: 'Jeringa', quantity: 0 })

    for (let i = 1; i <= 120; i += 1) {
      registerEntry(product.id, 1)
    }

    // Forzar empates en created_at para comprobar el desempate estable por id DESC.
    tmp.db
      .prepare("UPDATE movements SET created_at = '2026-05-01T10:00:00.000Z' WHERE id <= 60")
      .run()
    tmp.db
      .prepare("UPDATE movements SET created_at = '2026-05-02T10:00:00.000Z' WHERE id > 60")
      .run()

    const page1 = getMovementHistoryPage({ limit: 50, offset: 0 })
    const page2 = getMovementHistoryPage({ limit: 50, offset: 50 })
    const page3 = getMovementHistoryPage({ limit: 50, offset: 100 })
    const page4 = getMovementHistoryPage({ limit: 50, offset: 120 })

    assert.equal(page1.total, 120)
    assert.equal(page2.total, 120)
    assert.equal(page3.total, 120)
    assert.equal(page4.total, 120)

    assert.equal(page1.limit, 50)
    assert.equal(page1.offset, 0)
    assert.equal(page2.offset, 50)
    assert.equal(page3.offset, 100)

    assert.equal(page1.items.length, 50)
    assert.equal(page2.items.length, 50)
    assert.equal(page3.items.length, 20)
    assert.equal(page4.items.length, 0)

    const allItems = [...page1.items, ...page2.items, ...page3.items]
    const uniqueIds = new Set(allItems.map((item) => item.id))
    assert.equal(uniqueIds.size, 120)

    // Orden esperado: created_at DESC, id DESC -> ids 120..1 en orden estrictamente descendente.
    const expectedIds = Array.from({ length: 120 }, (_, index) => 120 - index)
    assert.deepEqual(
      allItems.map((item) => item.id),
      expectedIds
    )

    // Columnas coinciden con las de getMovementHistory(), incluyendo product_name.
    const fullHistory = getMovementHistory()
    assert.equal(fullHistory.length, 120)
    assert.deepEqual(Object.keys(page1.items[0]).sort(), Object.keys(fullHistory[0]).sort())
    assert.equal(page1.items[0].product_name, 'Jeringa')
  })

  it('acepta cadenas enteras y limites extremos (1 y 200)', () => {
    const product = createProduct({ name: 'Gasas', quantity: 0 })
    for (let i = 0; i < 5; i += 1) {
      registerEntry(product.id, 1)
    }

    const one = getMovementHistoryPage({ limit: '1', offset: '2' })
    assert.equal(one.limit, 1)
    assert.equal(one.offset, 2)
    assert.equal(one.total, 5)
    assert.equal(one.items.length, 1)

    const max = getMovementHistoryPage({ limit: 200, offset: 0 })
    assert.equal(max.limit, 200)
    assert.equal(max.offset, 0)
    assert.equal(max.total, 5)
    assert.equal(max.items.length, 5)
  })

  it('rechaza limit = 0, limit = 201 y valores no enteros o negativos en limit y offset', () => {
    for (const badLimit of [0, 201, -1, 1.5, '1.5', '', null, true, NaN]) {
      assert.throws(
        () => getMovementHistoryPage({ limit: badLimit }),
        ValidationError,
        `debe rechazar limit=${String(badLimit)}`
      )
    }

    for (const badOffset of [-1, -10, 1.5, '1.5', '', null, false, NaN]) {
      assert.throws(
        () => getMovementHistoryPage({ offset: badOffset }),
        ValidationError,
        `debe rechazar offset=${String(badOffset)}`
      )
    }
  })
})

describe('Paginacion de ventas: salesService.getSalesPage (C6)', () => {
  let tmp

  beforeEach(() => {
    tmp = createTempDb()
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('devuelve pagina vacia con valores por defecto (limit=50, offset=0) cuando no hay ventas', () => {
    assert.deepEqual(getSalesPage(), {
      items: [],
      total: 0,
      limit: 50,
      offset: 0
    })
  })

  it('pagina ventas sin solaparse, mantiene columnas item_count/total, orden estable y total coincide con getAllSales().length', () => {
    const p1 = createProduct({ name: 'Crema', quantity: 200, cost_price: 1000, sale_price: 2500 })
    const p2 = createProduct({ name: 'Gel', quantity: 200, cost_price: 2000, sale_price: 4000 })

    // 7 ventas repartidas en distintas fechas con empates en sale_date y created_at.
    const dates = [
      '2026-05-01',
      '2026-05-02',
      '2026-05-02',
      '2026-05-03',
      '2026-05-03',
      '2026-05-03',
      '2026-05-04'
    ]

    const createdSales = dates.map((sale_date, index) =>
      createSale({
        sale_date,
        items:
          index % 2 === 0
            ? [
                { product_id: p1.id, quantity: 2, unit_price: 2500 },
                { product_id: p2.id, quantity: 1, unit_price: 4000 }
              ]
            : [{ product_id: p1.id, quantity: 3, unit_price: 2500 }]
      })
    )

    // Igualar created_at en las ventas del 2026-05-03 para verificar desempate por id DESC.
    tmp.db
      .prepare("UPDATE sales SET created_at = '2026-05-03T12:00:00.000Z' WHERE sale_date = ?")
      .run('2026-05-03')

    const allSales = getAllSales()
    const page1 = getSalesPage({ limit: 3, offset: 0 })
    const page2 = getSalesPage({ limit: 3, offset: 3 })
    const page3 = getSalesPage({ limit: 3, offset: 6 })

    assert.equal(page1.total, allSales.length)
    assert.equal(page2.total, allSales.length)
    assert.equal(page3.total, allSales.length)
    assert.equal(page1.total, 7)

    assert.equal(page1.items.length, 3)
    assert.equal(page2.items.length, 3)
    assert.equal(page3.items.length, 1)

    const combined = [...page1.items, ...page2.items, ...page3.items]
    const uniqueIds = new Set(combined.map((sale) => sale.id))
    assert.equal(uniqueIds.size, 7)

    // Orden: sale_date DESC, created_at DESC, id DESC.
    // 2026-05-04 (idx 6) -> 2026-05-03 (idx 5, 4, 3) -> 2026-05-02 (idx 2, 1) -> 2026-05-01 (idx 0).
    assert.deepEqual(
      combined.map((sale) => sale.id),
      [
        createdSales[6].sale.id,
        createdSales[5].sale.id,
        createdSales[4].sale.id,
        createdSales[3].sale.id,
        createdSales[2].sale.id,
        createdSales[1].sale.id,
        createdSales[0].sale.id
      ]
    )

    // Conserva las columnas actuales de getAllSales (item_count, total, etc.).
    assert.deepEqual(Object.keys(combined[0]).sort(), Object.keys(allSales[0]).sort())

    // Venta idx 6 (par): 2 lineas -> 2*2500 + 1*4000 = 9000.
    assert.equal(combined[0].item_count, 2)
    assert.equal(combined[0].total, 9000)

    // Venta idx 5 (impar): 1 linea -> 3*2500 = 7500.
    assert.equal(combined[1].item_count, 1)
    assert.equal(combined[1].total, 7500)
  })

  it('rechaza limit = 0, limit = 201 y valores no enteros o negativos en limit y offset', () => {
    for (const badLimit of [0, 201, -1, 1.5, '1.5', '', null, true, NaN]) {
      assert.throws(
        () => getSalesPage({ limit: badLimit }),
        ValidationError,
        `debe rechazar limit=${String(badLimit)}`
      )
    }

    for (const badOffset of [-1, -5, 1.5, '1.5', '', null, false, NaN]) {
      assert.throws(
        () => getSalesPage({ offset: badOffset }),
        ValidationError,
        `debe rechazar offset=${String(badOffset)}`
      )
    }
  })
})
