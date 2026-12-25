import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ValidationError } from '../backend/shared/validation.js'
import * as productRepository from '../backend/modules/inventory/productRepository.js'
import * as movementRepository from '../backend/modules/inventory/movementRepository.js'
import {
  createProcedure,
  getProcedureItems,
  getProceduresPage,
  getTopProcedures
} from '../backend/modules/procedures/proceduresService.js'
import {
  createTemplate,
  listTemplates,
  removeTemplate,
  updateTemplate
} from '../backend/modules/procedures/templatesService.js'
import { createTempDb } from './helpers/tempDb.mjs'

let tmp

beforeEach(() => {
  tmp = createTempDb()
})

afterEach(() => {
  tmp.cleanup()
})

function seedProduct(name, { quantity = 10, unit = 'unidad' } = {}) {
  const product = productRepository.insert({
    name,
    category: null,
    quantity,
    minimum_quantity: 0,
    cost_price: 100,
    sale_price: 0
  })
  tmp.db.prepare('UPDATE products SET unit = ? WHERE id = ?').run(unit, product.id)
  return product
}

function rejects(action, pattern) {
  assert.throws(action, (error) => error instanceof ValidationError && pattern.test(error.message))
}

// [nombre, clave, precio] de cada procedimiento, del mas antiguo al mas reciente.
function history() {
  return tmp.db
    .prepare('SELECT name, name_key, price FROM procedures ORDER BY id')
    .all()
    .map(({ name, name_key, price }) => [name, name_key, price])
}

describe('templatesService: crear, listar, editar y eliminar', () => {
  it('crea con la forma de C12, sin revisar stock ni crear movimientos', () => {
    const gauze = seedProduct('Gasa', { quantity: 0 })
    const vitamin = seedProduct('Vitamina C', { unit: 'mL' })

    const template = createTemplate({
      name: '  Suero   terapia ',
      suggested_price: '180000',
      items: [
        { product_id: vitamin.id, quantity: '10' },
        { product_id: gauze.id, quantity: 5 }
      ]
    })

    const { created_at, updated_at, ...rest } = template
    assert.match(created_at, /^\d{4}-/)
    assert.match(updated_at, /^\d{4}-/)
    assert.deepEqual(rest, {
      id: 1,
      name: 'Suero terapia',
      name_key: 'sueroterapia',
      suggested_price: 180000,
      items: [
        { product_id: vitamin.id, product_name: 'Vitamina C', product_unit: 'mL', quantity: 10 },
        { product_id: gauze.id, product_name: 'Gasa', product_unit: 'unidad', quantity: 5 }
      ]
    })
    assert.deepEqual(listTemplates(), [template])
    assert.equal(movementRepository.countAll(), 0)
  })

  it('lista por name_key, cada frecuente con sus insumos', () => {
    const gauze = seedProduct('Gasa')
    createTemplate({ name: 'Zeta', items: [{ product_id: gauze.id, quantity: 1 }] })
    createTemplate({ name: 'Ácido' })
    createTemplate({ name: 'botox', items: [{ product_id: gauze.id, quantity: 2 }] })

    assert.deepEqual(
      listTemplates().map(({ name, items }) => [name, items.map((item) => item.quantity)]),
      [
        ['Ácido', []],
        ['botox', [2]],
        ['Zeta', [1]]
      ]
    )
  })

  it('distingue el precio sugerido vacio (null) del 0', () => {
    const priceOf = (name, suggested_price) =>
      createTemplate({ name, suggested_price }).suggested_price

    assert.equal(priceOf('A'), null)
    assert.equal(priceOf('B', ''), null)
    assert.equal(priceOf('C', null), null)
    assert.equal(priceOf('D', 0), 0)
    assert.equal(priceOf('E', '0'), 0)
    rejects(() => priceOf('F', -1), /El precio sugerido no puede ser negativo/)
    rejects(() => priceOf('F', 1.5), /El precio sugerido debe ser un número entero/)
  })

  it('rechaza nombres vacios o sin clave, e insumos repetidos o invalidos', () => {
    const gauze = seedProduct('Gasa')
    rejects(() => createTemplate(), /nombre del procedimiento es obligatorio/)
    rejects(() => createTemplate({ name: '´' }), /debe tener letras o números/)
    rejects(() => createTemplate({ name: 'x'.repeat(81) }), /80 caracteres/)

    const line = { product_id: gauze.id, quantity: 1 }
    rejects(() => createTemplate({ name: 'A', items: [line, line] }), /"Gasa" está repetido/)
    rejects(() => createTemplate({ name: 'A', items: [{ ...line, quantity: 0 }] }), /mayor que 0/)
    rejects(() => createTemplate({ name: 'A', items: [{ product_id: 99, quantity: 1 }] }), /existe/)
    assert.deepEqual(listTemplates(), [])
  })

  it('editar reemplaza los insumos y no altera los procedimientos registrados', () => {
    const gauze = seedProduct('Gasa')
    const cotton = seedProduct('Algodón')
    const items = [{ product_id: gauze.id, quantity: 1 }]
    const template = createTemplate({ name: 'Curación', suggested_price: 5000, items })
    const { procedure } = createProcedure({ name: 'Curación', price: 5000, items })
    const pageBefore = getProceduresPage()
    const itemsBefore = getProcedureItems(procedure.id)
    tmp.db.prepare("UPDATE procedure_templates SET updated_at = '2020-01-01T00:00:00.000Z'").run()

    const updated = updateTemplate(template.id, {
      name: 'Curación',
      suggested_price: 9000,
      items: [{ product_id: cotton.id, quantity: 4 }]
    })

    assert.equal(updated.suggested_price, 9000)
    assert.equal(updated.created_at, template.created_at)
    assert.ok(updated.updated_at > '2020-01-01T00:00:00.000Z')
    assert.deepEqual(
      updated.items.map((item) => [item.product_name, item.quantity]),
      [['Algodón', 4]]
    )
    assert.deepEqual(listTemplates(), [updated])
    assert.deepEqual(getProceduresPage(), pageBefore)
    assert.deepEqual(getProcedureItems(procedure.id), itemsBefore)
  })

  it('una edicion que falla no cambia nada', () => {
    const gauze = seedProduct('Gasa')
    const template = createTemplate({
      name: 'Curación',
      items: [{ product_id: gauze.id, quantity: 1 }]
    })
    createProcedure({ name: 'Curación', price: 1 })

    // Falla el ultimo paso, renombrar el historial: se revierte tambien el frecuente.
    tmp.db.exec(`CREATE TEMP TRIGGER fail_rename BEFORE UPDATE ON main.procedures
                 BEGIN SELECT RAISE(ABORT, 'fallo simulado'); END`)
    assert.throws(() => updateTemplate(template.id, { name: 'Otra' }), /fallo simulado/)

    assert.deepEqual(listTemplates(), [template])
    assert.deepEqual(history(), [['Curación', 'curacion', 1]])
  })

  it('editar o eliminar un frecuente inexistente se rechaza', () => {
    rejects(() => updateTemplate(9, { name: 'A' }), /El procedimiento frecuente no existe/)
    rejects(() => removeTemplate(9), /El procedimiento frecuente no existe/)
  })
})

describe('templatesService: nombres sin duplicados (spec 5.4)', () => {
  it('rechaza un duplicado al crear y al renombrar, con el mensaje literal', () => {
    createTemplate({ name: 'Sueroterapia' })
    const other = createTemplate({ name: 'Valoración' })
    createProcedure({ name: 'Valoración', price: 1 })
    const message = 'Ya existe el procedimiento frecuente "Sueroterapia".'

    for (const action of [
      () => createTemplate({ name: 'SUERO terápia' }),
      () => updateTemplate(other.id, { name: ' suero TERAPIA ' })
    ]) {
      assert.throws(action, { name: 'ValidationError', message })
    }
    assert.deepEqual(
      listTemplates().map((template) => template.name),
      ['Sueroterapia', 'Valoración']
    )
    assert.deepEqual(history(), [['Valoración', 'valoracion', 1]])
  })

  it('al registrar manda el nombre del frecuente', () => {
    createTemplate({ name: 'Sueroterapia' })
    assert.equal(
      createProcedure({ name: 'SUERO terapia', price: 1 }).procedure.name,
      'Sueroterapia'
    )
  })

  it('al crear, el historial con esa clave adopta su nombre y el resto no cambia', () => {
    createProcedure({ name: 'suero terapia', price: 100 })
    createProcedure({ name: 'Valoración', price: 200 })
    createTemplate({ name: 'Sueroterapia' })

    assert.deepEqual(history(), [
      ['Sueroterapia', 'sueroterapia', 100],
      ['Valoración', 'valoracion', 200]
    ])
  })

  it('renombrar actualiza nombre y clave del historial, y el reporte sigue en una fila', () => {
    const template = createTemplate({ name: 'Sueroterpia' })
    createProcedure({ name: 'Sueroterpia', price: 100 })
    updateTemplate(template.id, { name: 'Sueroterapia' })
    createProcedure({ name: 'Sueroterapia', price: 200 })

    assert.deepEqual(history(), [
      ['Sueroterapia', 'sueroterapia', 100],
      ['Sueroterapia', 'sueroterapia', 200]
    ])
    const report = getTopProcedures()
    assert.equal(report.length, 1)
    assert.equal(report[0].revenue, 300)
  })

  it('renombrar a una clave que ya usa el historial de otro nombre los unifica', () => {
    const template = createTemplate({ name: 'Suero' })
    createProcedure({ name: 'Suero', price: 100 })
    createProcedure({ name: 'SUERO TERAPIA', price: 200 })
    createProcedure({ name: 'Valoración', price: 300 })

    updateTemplate(template.id, { name: 'Sueroterapia' })
    assert.deepEqual(history(), [
      ['Sueroterapia', 'sueroterapia', 100],
      ['Sueroterapia', 'sueroterapia', 200],
      ['Valoración', 'valoracion', 300]
    ])
  })

  it('renombrar sin cambiar la clave actualiza el nombre del historial', () => {
    const template = createTemplate({ name: 'valoracion' })
    createProcedure({ name: 'valoracion', price: 100 })

    assert.equal(updateTemplate(template.id, { name: 'Valoración' }).name, 'Valoración')
    assert.deepEqual(history(), [['Valoración', 'valoracion', 100]])
  })

  it('eliminar no cambia el historial y su nombre se sigue usando', () => {
    const gauze = seedProduct('Gasa')
    const template = createTemplate({
      name: 'Sueroterapia',
      items: [{ product_id: gauze.id, quantity: 1 }]
    })
    createProcedure({ name: 'Sueroterapia', price: 100 })
    const before = getProceduresPage()

    assert.equal(removeTemplate(template.id), true)
    assert.deepEqual(listTemplates(), [])
    assert.equal(
      tmp.db.prepare('SELECT COUNT(*) AS total FROM procedure_template_items').get().total,
      0
    )
    assert.deepEqual(getProceduresPage(), before)
    assert.equal(createProcedure({ name: 'SUEROTERAPIA', price: 1 }).procedure.name, 'Sueroterapia')
  })
})
