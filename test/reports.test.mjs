import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ValidationError } from '../backend/shared/validation.js'
import * as productRepository from '../backend/modules/inventory/productRepository.js'
import * as inventoryService from '../backend/modules/inventory/inventoryService.js'
import * as dashboardService from '../backend/modules/inventory/dashboardService.js'
import { createSale } from '../backend/modules/sales/salesService.js'
import { createProcedure } from '../backend/modules/procedures/proceduresService.js'
import {
  getMovementHistoryPage,
  getRecentMovements,
  getSummary
} from '../backend/modules/reports/reportsService.js'
import { createTempDb } from './helpers/tempDb.mjs'

let tmp

beforeEach(() => {
  tmp = createTempDb()
})

afterEach(() => {
  tmp.cleanup()
})

function seedProduct({ name, quantity = 100, cost_price = 1000 }) {
  return productRepository.insert({
    name,
    category: 'General',
    quantity,
    minimum_quantity: 0,
    cost_price,
    sale_price: 0
  })
}

// Ejemplo de referencia de la spec 5.2, mas la venta de 50.000 con costo 30.000.
function seedReferenceExample(date = '2026-12-01') {
  const kit = seedProduct({ name: 'Equipo de suero', cost_price: 1000 })
  const vitamin = seedProduct({ name: 'Vitamina C', cost_price: 350 })
  const gauze = seedProduct({ name: 'Gasa', cost_price: 0 })
  const retail = seedProduct({ name: 'Crema', cost_price: 30000 })
  const base = [
    { product_id: kit.id, quantity: 2 },
    { product_id: vitamin.id, quantity: 10 }
  ]
  const register = (name, price, items) =>
    createProcedure({ name, price, items, procedure_date: date })

  register('Sueroterapia', 180000, [...base, { product_id: gauze.id, quantity: 1 }])
  register('Sueroterapia', 0, base)
  register('Valoración', 50000, [])
  createSale({
    sale_date: date,
    items: [{ product_id: retail.id, quantity: 1, unit_price: 50000 }]
  })
}

// Registra las consultas de origen que se ejecutan mientras corre `action`.
function countOriginQueries(action) {
  const { db } = tmp
  const originalPrepare = db.prepare
  let executions = 0

  db.prepare = (sql) => {
    const statement = originalPrepare.call(db, sql)
    if (sql.includes('json_each')) {
      const originalAll = statement.all.bind(statement)
      statement.all = (...args) => {
        executions += 1
        return originalAll(...args)
      }
    }
    return statement
  }

  try {
    return { result: action(), executions }
  } finally {
    delete db.prepare
  }
}

const withoutOrigin = (movements) =>
  movements.map((movement) => {
    const copy = { ...movement }
    delete copy.origin
    return copy
  })

describe('reportsService: getSummary', () => {
  it('suma procedimientos y ventas del ejemplo de referencia con la forma de C13', () => {
    seedReferenceExample()

    assert.deepEqual(getSummary({ from: '2026-12-01', to: '2026-12-01' }), {
      procedures: {
        count: 3,
        courtesy_count: 1,
        courtesy_cost: 5500,
        revenue: 230000,
        cost: 11000,
        profit: 219000,
        average_ticket: 76667,
        missing_cost_count: 1
      },
      sales: { count: 1, revenue: 50000, cost: 30000, profit: 20000, missing_cost_count: 0 },
      total: {
        revenue: 280000,
        cost: 41000,
        profit: 239000,
        margin: 239000 / 280000,
        missing_cost_count: 1
      }
    })
  })

  it('un periodo vacio da ceros, con ticket y margen sin valor', () => {
    seedReferenceExample()

    const summary = getSummary({ from: '2020-01-01', to: '2020-01-31' })

    assert.equal(summary.procedures.count, 0)
    assert.equal(summary.procedures.average_ticket, null)
    assert.equal(summary.sales.count, 0)
    assert.deepEqual(summary.total, {
      revenue: 0,
      cost: 0,
      profit: 0,
      margin: null,
      missing_cost_count: 0
    })
  })

  it('sin filtros incluye todo, y rechaza un rango invertido', () => {
    seedReferenceExample()

    assert.equal(getSummary().total.revenue, 280000)
    assert.equal(getSummary(null).total.revenue, 280000)
    assert.throws(() => getSummary({ from: '2026-12-02', to: '2026-12-01' }), ValidationError)
  })
})

describe('reportsService: origen de los movimientos', () => {
  // Deja 4 movimientos: entrada y salida manuales, salida de venta y de procedimiento.
  function seedMixedMovements() {
    const product = seedProduct({ name: 'Jeringa' })
    const entry = inventoryService.registerEntry(product.id, 5).movement
    const manualExit = inventoryService.registerExit(product.id, 1).movement
    const sale = createSale({
      items: [{ product_id: product.id, quantity: 2, unit_price: 100 }]
    })
    const procedure = createProcedure({
      name: 'Sueroterapia',
      price: 1000,
      items: [{ product_id: product.id, quantity: 3 }]
    })

    return new Map([
      [entry.id, null],
      [manualExit.id, null],
      [sale.items[0].movement_id, { type: 'sale', id: sale.sale.id, name: null }],
      [
        procedure.items[0].movement_id,
        { type: 'procedure', id: procedure.procedure.id, name: 'Sueroterapia' }
      ]
    ])
  }

  const originsById = (movements) =>
    new Map(movements.map((movement) => [movement.id, movement.origin]))

  it('la pagina añade el origen sin perder campos, con una sola consulta', () => {
    const expected = seedMixedMovements()

    const { result, executions } = countOriginQueries(() => getMovementHistoryPage())

    assert.equal(executions, 1)
    assert.deepEqual(originsById(result.items), expected)
    assert.deepEqual(
      { ...result, items: withoutOrigin(result.items) },
      inventoryService.getMovementHistoryPage()
    )
  })

  it('los movimientos recientes del Dashboard llevan el mismo origen', () => {
    const expected = seedMixedMovements()

    const { result, executions } = countOriginQueries(() => getRecentMovements())

    assert.equal(executions, 1)
    assert.deepEqual(originsById(result), expected)
    assert.deepEqual(withoutOrigin(result), dashboardService.getRecentMovements())
  })

  it('resuelve una pagina de 200 movimientos con una sola consulta', () => {
    const product = seedProduct({ name: 'Gasa', quantity: 500 })
    for (let index = 0; index < 100; index += 1) {
      createSale({ items: [{ product_id: product.id, quantity: 1, unit_price: 100 }] })
      createProcedure({
        name: 'Curación',
        price: 0,
        items: [{ product_id: product.id, quantity: 1 }]
      })
    }

    const { result, executions } = countOriginQueries(() => getMovementHistoryPage({ limit: 200 }))

    assert.equal(executions, 1)
    assert.equal(result.items.length, 200)
    assert.equal(result.items.filter((item) => item.origin.type === 'sale').length, 100)
    assert.equal(result.items.filter((item) => item.origin.type === 'procedure').length, 100)
  })

  it('una pagina vacia no consulta el origen', () => {
    const { result, executions } = countOriginQueries(() => ({
      page: getMovementHistoryPage(),
      recent: getRecentMovements()
    }))

    assert.equal(executions, 0)
    assert.deepEqual(result.page.items, [])
    assert.deepEqual(result.recent, [])
  })
})
