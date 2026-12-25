import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ValidationError } from '../backend/shared/validation.js'
import { MAX_AMOUNT, MAX_QUANTITY, todayLocalIso } from '../backend/shared/normalize.js'
import * as productRepository from '../backend/modules/inventory/productRepository.js'
import * as movementRepository from '../backend/modules/inventory/movementRepository.js'
import {
  cancelProcedure,
  createProcedure,
  getProcedureItems,
  getProceduresPage,
  getSummary,
  getSupplyUsage,
  getTopProcedures
} from '../backend/modules/procedures/proceduresService.js'
import { createTemplate, listTemplates } from '../backend/modules/procedures/templatesService.js'
import { createTempDb } from './helpers/tempDb.mjs'

let tmp

beforeEach(() => {
  tmp = createTempDb()
})

afterEach(() => {
  tmp.cleanup()
})

// `unit` se marca con SQL: productRepository aun no lo acepta en este bloque (C10).
function seedProduct({ name, quantity = 100, cost_price = 1000, unit = 'unidad' }) {
  const product = productRepository.insert({
    name,
    category: 'General',
    quantity,
    minimum_quantity: 0,
    cost_price,
    sale_price: 0
  })
  tmp.db.prepare('UPDATE products SET unit = ? WHERE id = ?').run(unit, product.id)
  return product
}

function setCost(product, cost_price) {
  productRepository.update(product.id, {
    ...productRepository.findById(product.id),
    cost_price
  })
}

const stockOf = (product) => productRepository.findById(product.id).quantity

// Estado comparable de la BD (sin updated_at de products, que cambia al tocar el stock).
function snapshotDbState() {
  const all = (sql) => tmp.db.prepare(sql).all()
  return {
    products: all('SELECT id, name, quantity, cost_price FROM products ORDER BY id'),
    movements: all('SELECT * FROM movements ORDER BY id'),
    procedures: all('SELECT * FROM procedures ORDER BY id'),
    items: all('SELECT * FROM procedure_items ORDER BY id'),
    templates: all('SELECT * FROM procedure_templates ORDER BY id'),
    templateItems: all('SELECT * FROM procedure_template_items ORDER BY id')
  }
}

function rejects(action, pattern) {
  assert.throws(action, (error) => error instanceof ValidationError && pattern.test(error.message))
}

// Ejemplo de referencia de la spec 5.2.
function seedReferenceExample(date = '2026-12-01') {
  const kit = seedProduct({ name: 'Equipo de suero', cost_price: 1000 })
  const vitamin = seedProduct({ name: 'Vitamina C', cost_price: 350, unit: 'mL' })
  const gauze = seedProduct({ name: 'Gasa', cost_price: 0 })
  const base = [
    { product_id: kit.id, quantity: 2 },
    { product_id: vitamin.id, quantity: 10 }
  ]

  const paid = createProcedure({
    name: 'Sueroterapia',
    procedure_date: date,
    price: 180000,
    items: [...base, { product_id: gauze.id, quantity: 1 }]
  })
  const courtesy = createProcedure({
    name: 'Sueroterapia',
    procedure_date: date,
    price: 0,
    items: base
  })
  const visit = createProcedure({ name: 'Valoración', procedure_date: date, price: 50000 })

  return { kit, vitamin, gauze, paid, courtesy, visit }
}

describe('proceduresService: createProcedure', () => {
  it('descuenta stock, crea salidas vinculadas y devuelve las formas de C11', () => {
    const { kit, vitamin, gauze, paid } = seedReferenceExample()

    const { created_at, ...procedure } = paid.procedure
    assert.match(created_at, /^\d{4}-\d{2}-\d{2}T/)
    assert.deepEqual(procedure, {
      id: 1,
      name: 'Sueroterapia',
      name_key: 'sueroterapia',
      procedure_date: '2026-12-01',
      price: 180000,
      item_count: 3,
      cost: 5500,
      profit: 174500,
      missing_cost: 1
    })
    assert.equal(paid.template_created, false)
    assert.deepEqual(paid.items[1], {
      id: 2,
      procedure_id: 1,
      product_id: vitamin.id,
      product_name: 'Vitamina C',
      product_unit: 'mL',
      movement_id: paid.items[1].movement_id,
      quantity: 10,
      unit_cost: 350
    })
    assert.deepEqual(getProcedureItems(1), paid.items)

    assert.equal(stockOf(kit), 96)
    assert.equal(stockOf(vitamin), 80)
    assert.equal(stockOf(gauze), 99)

    const [movement] = movementRepository.findByProductId(gauze.id)
    assert.equal(movement.id, paid.items[2].movement_id)
    assert.equal(movement.type, 'EXIT')
    assert.equal(movement.quantity, 1)
  })

  it('acepta 0 insumos, con lista vacia o ausente, y usa la fecha de hoy por defecto', () => {
    const before = todayLocalIso()
    const { procedure, items } = createProcedure({ name: 'Valoración', price: '50000', items: [] })
    const after = todayLocalIso()

    assert.ok([before, after].includes(procedure.procedure_date))
    assert.deepEqual(items, [])
    assert.equal(procedure.price, 50000)
    assert.equal(procedure.item_count, 0)
    assert.equal(procedure.cost, 0)
    assert.equal(procedure.missing_cost, 0)
    assert.deepEqual(createProcedure({ name: 'Valoración', price: 1 }).items, [])
    assert.equal(movementRepository.countAll(), 0)
  })

  it('rechaza el precio vacio, null o ausente, y acepta 0 como cortesia', () => {
    for (const price of ['', '   ', null, undefined]) {
      rejects(() => createProcedure({ name: 'Control', price }), /El precio es obligatorio/)
    }
    for (const price of [-1, 1.5, 'abc', true, MAX_AMOUNT + 1]) {
      rejects(() => createProcedure({ name: 'Control', price }), /^El precio /)
    }
    assert.equal(getProceduresPage().total, 0)

    assert.equal(createProcedure({ name: 'Control', price: 0 }).procedure.price, 0)
    assert.equal(createProcedure({ name: 'Control', price: MAX_AMOUNT }).procedure.price, 1e9)
    assert.equal(getSummary().courtesy_count, 1)
  })

  it('valida el nombre y la fecha', () => {
    for (const name of ['', '   ', null, undefined, 5]) {
      rejects(() => createProcedure({ name, price: 1 }), /nombre del procedimiento es obligatorio/)
    }
    rejects(() => createProcedure(), /nombre del procedimiento es obligatorio/)
    rejects(() => createProcedure({ name: ' ´ ', price: 1 }), /debe tener letras o números/)
    rejects(() => createProcedure({ name: 'a'.repeat(81), price: 1 }), /80 caracteres/)
    rejects(
      () => createProcedure({ name: 'Control', price: 1, procedure_date: '2026-02-30' }),
      /fecha del procedimiento no es válida/
    )

    const { procedure } = createProcedure({ name: `  ${'a'.repeat(40)}   b  `, price: 1 })
    assert.equal(procedure.name, `${'a'.repeat(40)} b`)
    assert.equal(createProcedure({ name: 'c'.repeat(80), price: 1 }).procedure.name.length, 80)
  })

  it('rechaza productos repetidos, inexistentes y cantidades invalidas sin guardar nada', () => {
    const gauze = seedProduct({ name: 'Gasa' })
    const before = snapshotDbState()
    const attempt = (items) => () => createProcedure({ name: 'Curación', price: 1000, items })

    rejects(
      attempt([
        { product_id: gauze.id, quantity: 1 },
        { product_id: String(gauze.id), quantity: 2 }
      ]),
      /"Gasa" está repetido/
    )
    for (const product_id of [999, '', null, undefined, {}]) {
      rejects(attempt([{ product_id, quantity: 1 }]), /insumos no existe/)
    }
    rejects(attempt([null]), /insumos no existe/)
    rejects(attempt('gasa'), /lista de insumos no es válida/)
    for (const quantity of [0, -1, 1.5, '', null, MAX_QUANTITY + 1]) {
      rejects(attempt([{ product_id: gauze.id, quantity }]), /La cantidad de "Gasa"/)
    }

    assert.deepEqual(snapshotDbState(), before)
  })

  it('si el tercer insumo no tiene stock, se revierte todo, tambien con save_as_template', () => {
    const first = seedProduct({ name: 'Jeringa' })
    const second = seedProduct({ name: 'Algodón' })
    const third = seedProduct({ name: 'Alcohol', quantity: 2 })
    const before = snapshotDbState()

    for (const save_as_template of [false, true]) {
      rejects(
        () =>
          createProcedure({
            name: 'Curación',
            price: 1000,
            save_as_template,
            items: [
              { product_id: first.id, quantity: 1 },
              { product_id: second.id, quantity: 1 },
              { product_id: third.id, quantity: 3 }
            ]
          }),
        /No hay stock suficiente de "Alcohol"\. Disponible: 2, solicitado: 3\./
      )
      assert.deepEqual(snapshotDbState(), before)
    }
  })

  it('cambiar cost_price despues no altera un procedimiento registrado', () => {
    const { kit, gauze, paid } = seedReferenceExample()
    const summary = getSummary()
    setCost(kit, 9999)
    setCost(gauze, 9999)

    assert.deepEqual(getProcedureItems(paid.procedure.id), paid.items)
    assert.deepEqual(getSummary(), summary)
  })

  it('save_as_template crea el frecuente con el precio, o null si es cortesia', () => {
    const gauze = seedProduct({ name: 'Gasa' })
    const items = [{ product_id: gauze.id, quantity: 2 }]
    const save = (name, price) =>
      createProcedure({ name, price, items, save_as_template: true }).template_created

    assert.equal(save('Curación', 30000), true)
    assert.equal(save('Control', 0), true)

    const [control, curacion] = listTemplates()
    assert.equal(control.suggested_price, null)
    assert.equal(curacion.suggested_price, 30000)
    assert.deepEqual(curacion.items, [
      { product_id: gauze.id, product_name: 'Gasa', product_unit: 'unidad', quantity: 2 }
    ])
  })

  it('save_as_template con clave existente no falla ni cambia el frecuente', () => {
    createTemplate({ name: 'Sueroterapia', suggested_price: 180000 })
    const before = listTemplates()

    const result = createProcedure({ name: 'SUERO terapia', price: 5, save_as_template: true })
    assert.equal(result.template_created, false)
    assert.equal(result.procedure.name, 'Sueroterapia')
    assert.deepEqual(listTemplates(), before)
  })
})

describe('proceduresService: cancelProcedure', () => {
  it('devuelve el stock y borra solo sus propios movimientos', () => {
    const { kit, vitamin } = seedReferenceExample()
    movementRepository.insert({ product_id: kit.id, type: 'ENTRY', quantity: 5 })
    createTemplate({ name: 'Curación', items: [{ product_id: kit.id, quantity: 1 }] })
    const before = snapshotDbState()

    const { procedure } = createProcedure({
      name: 'Curación',
      price: 1000,
      items: [
        { product_id: kit.id, quantity: 3 },
        { product_id: vitamin.id, quantity: 4 }
      ]
    })
    assert.notDeepEqual(snapshotDbState(), before)

    assert.equal(cancelProcedure(procedure.id), true)
    assert.deepEqual(snapshotDbState(), before)
    assert.deepEqual(getProcedureItems(procedure.id), [])
  })

  it('anula un procedimiento sin insumos y rechaza uno inexistente', () => {
    const { procedure } = createProcedure({ name: 'Valoración', price: 1 })
    assert.equal(cancelProcedure(procedure.id), true)
    rejects(() => cancelProcedure(procedure.id), /El procedimiento no existe/)
    rejects(() => cancelProcedure(undefined), /número entero/)
  })

  it('si falla a mitad de camino, no cambia nada', () => {
    const { paid } = seedReferenceExample()
    const before = snapshotDbState()
    tmp.db.exec(`CREATE TEMP TRIGGER fail_delete BEFORE DELETE ON main.movements
                 BEGIN SELECT RAISE(ABORT, 'fallo simulado'); END`)

    assert.throws(() => cancelProcedure(paid.procedure.id), /fallo simulado/)
    assert.deepEqual(snapshotDbState(), before)
  })
})

describe('proceduresService: nombres al registrar', () => {
  it('adopta el nombre del historial y agrupa en una sola fila', () => {
    createProcedure({ name: 'Sueroterapia', price: 100 })
    const { procedure } = createProcedure({ name: ' SUERO   terapia ', price: 200 })

    assert.equal(procedure.name, 'Sueroterapia')
    assert.equal(procedure.name_key, 'sueroterapia')
    assert.equal(getTopProcedures().length, 1)
    assert.equal(getTopProcedures()[0].count, 2)
  })

  it('al guardar como frecuente usa tambien el nombre del historial', () => {
    createProcedure({ name: 'Sueroterapia', price: 100 })
    createProcedure({ name: 'SUEROTERAPIA', price: 200, save_as_template: true })

    assert.equal(listTemplates()[0].name, 'Sueroterapia')
    assert.deepEqual(
      getProceduresPage().items.map((procedure) => procedure.name),
      ['Sueroterapia', 'Sueroterapia']
    )
  })
})

describe('proceduresService: getProceduresPage', () => {
  it('ordena por fecha, creacion e id, y pagina segun C6', () => {
    const ids = ['2026-01-02', '2026-01-03', '2026-01-02'].map(
      (procedure_date) =>
        createProcedure({ name: 'Control', price: 1, procedure_date }).procedure.id
    )
    tmp.db.prepare("UPDATE procedures SET created_at = '2026-01-05T00:00:00.000Z'").run()

    const page = getProceduresPage()
    assert.deepEqual(
      page.items.map((procedure) => procedure.id),
      [ids[1], ids[2], ids[0]]
    )
    assert.equal(page.total, 3)
    assert.equal(page.limit, 50)
    assert.equal(page.offset, 0)

    tmp.db
      .prepare("UPDATE procedures SET created_at = '2026-01-06T00:00:00.000Z' WHERE id = ?")
      .run(ids[0])
    const second = getProceduresPage({ limit: 1, offset: 1 })
    assert.equal(second.items[0].id, ids[0])
    assert.equal(second.total, 3)

    rejects(() => getProceduresPage({ limit: 201 }), /entre 1 y 200/)
    rejects(() => getProceduresPage({ offset: -1 }), /desplazamiento/)
  })

  it('no repite el precio por insumo y conserva los procedimientos sin insumos', () => {
    seedReferenceExample()
    assert.deepEqual(
      getProceduresPage().items.map(({ price, item_count, cost, profit, missing_cost }) => [
        price,
        item_count,
        cost,
        profit,
        missing_cost
      ]),
      [
        [50000, 0, 0, 50000, 0],
        [0, 2, 5500, -5500, 0],
        [180000, 3, 5500, 174500, 1]
      ]
    )
  })
})

describe('proceduresService: reportes', () => {
  it('getSummary da las cifras exactas del ejemplo de referencia', () => {
    seedReferenceExample()
    assert.deepEqual(getSummary(), {
      count: 3,
      courtesy_count: 1,
      courtesy_cost: 5500,
      revenue: 230000,
      cost: 11000,
      profit: 219000,
      average_ticket: 76667,
      missing_cost_count: 1
    })
  })

  it('getSummary sin procedimientos da ceros y average_ticket null', () => {
    assert.deepEqual(getSummary(), {
      count: 0,
      courtesy_count: 0,
      courtesy_cost: 0,
      revenue: 0,
      cost: 0,
      profit: 0,
      average_ticket: null,
      missing_cost_count: 0
    })
  })

  it('average_ticket es 0, no null, si solo hay cortesias', () => {
    createProcedure({ name: 'Control', price: 0 })
    assert.equal(getSummary().average_ticket, 0)
  })

  it('los filtros de fecha son inclusivos y validan el rango y el limite', () => {
    seedReferenceExample('2026-12-01')
    createProcedure({ name: 'Control', price: 10, procedure_date: '2026-12-05' })

    assert.equal(getSummary({ from: '2026-12-01', to: '2026-12-01' }).revenue, 230000)
    assert.equal(getSummary({ from: '2026-12-02', to: '2026-12-05' }).revenue, 10)
    assert.equal(getSummary({ from: '', to: null }).count, 4)
    assert.equal(getTopProcedures({ from: '2026-12-02' }).length, 1)
    assert.equal(getTopProcedures({ limit: 1 }).length, 1)
    assert.deepEqual(getSupplyUsage({ from: '2026-12-02' }), [])
    assert.equal(getSupplyUsage({ to: '2026-12-01', limit: 2 }).length, 2)

    for (const report of [getSummary, getTopProcedures, getSupplyUsage]) {
      rejects(() => report({ from: '2026-12-02', to: '2026-12-01' }), /no puede ser posterior/)
      rejects(() => report({ from: '1 dic' }), /La fecha inicial no es válida/)
    }
    for (const report of [getTopProcedures, getSupplyUsage]) {
      rejects(() => report({ limit: 0 }), /entre 1 y 100/)
      rejects(() => report({ limit: 101 }), /entre 1 y 100/)
    }
  })

  it('getTopProcedures agrupa el ejemplo de referencia', () => {
    seedReferenceExample()
    assert.deepEqual(getTopProcedures(), [
      {
        name_key: 'sueroterapia',
        name: 'Sueroterapia',
        count: 2,
        courtesy_count: 1,
        revenue: 180000,
        cost: 11000,
        profit: 169000,
        margin: 169000 / 180000
      },
      {
        name_key: 'valoracion',
        name: 'Valoración',
        count: 1,
        courtesy_count: 0,
        revenue: 50000,
        cost: 0,
        profit: 50000,
        margin: 1
      }
    ])
  })

  it('getTopProcedures ordena por cada metrica, con margin null al final y desempate', () => {
    const gauze = seedProduct({ name: 'Gasa', cost_price: 100 })
    const add = (name, price, quantity) =>
      createProcedure({
        name,
        price,
        items: quantity ? [{ product_id: gauze.id, quantity }] : []
      })
    add('Delta', 0) // solo cortesia: margin null
    add('Delta', 0)
    add('Delta', 0)
    add('Charlie', 1000, 9) // ganancia 100, margen 0,1
    add('Bravo', 200) // ganancia 200, margen 1
    add('Alfa', 200) // empata con Bravo
    add('Eco', 100, 2) // ganancia -100, margen -1

    const order = (metric) => getTopProcedures({ metric }).map((row) => row.name)
    assert.deepEqual(order(undefined), ['Delta', 'Alfa', 'Bravo', 'Charlie', 'Eco'])
    assert.deepEqual(order('count'), order(undefined))
    assert.deepEqual(order('revenue'), ['Charlie', 'Alfa', 'Bravo', 'Eco', 'Delta'])
    assert.deepEqual(order('profit'), ['Alfa', 'Bravo', 'Charlie', 'Delta', 'Eco'])
    assert.deepEqual(order('margin'), ['Alfa', 'Bravo', 'Charlie', 'Eco', 'Delta'])
    assert.equal(getTopProcedures({ metric: 'margin' }).at(-1).margin, null)

    // Un valor fuera de la lista usa el orden por defecto y nunca llega al SQL.
    assert.deepEqual(order('name; DROP TABLE procedures'), order('count'))
    assert.deepEqual(order('constructor'), order('count'))
  })

  it('getSupplyUsage suma cantidades y costos, tambien de cortesias', () => {
    const { kit, vitamin, gauze } = seedReferenceExample()
    const row = (product, product_unit, quantity_used, procedure_count, cost, missing_cost) => ({
      product_id: product.id,
      product_name: product.name,
      product_unit,
      quantity_used,
      procedure_count,
      cost,
      missing_cost
    })
    const expected = [
      row(vitamin, 'mL', 20, 2, 7000, 0),
      row(kit, 'unidad', 4, 2, 4000, 0),
      row(gauze, 'unidad', 1, 1, 0, 1)
    ]

    assert.deepEqual(getSupplyUsage(), expected)
    assert.deepEqual(getSupplyUsage({ metric: 'otra' }), expected)
    // Empate a 2 procedimientos: se ordena por nombre.
    assert.deepEqual(getSupplyUsage({ metric: 'procedures' }), [
      expected[1],
      expected[0],
      expected[2]
    ])
  })
})
