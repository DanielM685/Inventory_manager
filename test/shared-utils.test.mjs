import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { nameKey as backendNameKey } from '../backend/shared/text.js'
import { nameKey as rendererNameKey } from '../src/utils/text.js'
import {
  MAX_AMOUNT,
  MAX_QUANTITY,
  normalizeDateRange,
  normalizeNonNegativeAmount,
  normalizePage,
  normalizePositiveQuantity,
  normalizeReportLimit,
  todayLocalIso
} from '../backend/shared/normalize.js'
import { ValidationError } from '../backend/shared/validation.js'
import { formatQuantity } from '../src/utils/format.js'
import { UNIT_OPTIONS } from '../src/utils/units.js'
import { unitCostFromPack } from '../src/utils/cost.js'

describe('nameKey (backend y renderer)', () => {
  const cases = [
    ['Sueroterapia', 'sueroterapia'],
    [' SUERO  terapia ', 'sueroterapia'],
    ['Valoración', 'valoracion'],
    ['VALORACION', 'valoracion'],
    ['Uña', 'una']
  ]

  it('da el mismo resultado en backend y renderer para todos los casos', () => {
    for (const [input, expected] of cases) {
      assert.equal(backendNameKey(input), expected, `backend: ${input}`)
      assert.equal(rendererNameKey(input), expected, `renderer: ${input}`)
      assert.equal(backendNameKey(input), rendererNameKey(input), `match: ${input}`)
    }
  })

  it('agrupa variantes con tildes, mayusculas y espacios', () => {
    assert.equal(backendNameKey('Sueroterapia'), backendNameKey(' SUERO  terapia '))
    assert.equal(backendNameKey('Valoración'), backendNameKey('VALORACION'))
    assert.equal(rendererNameKey('Sueroterapia'), rendererNameKey(' SUERO  terapia '))
    assert.equal(rendererNameKey('Valoración'), rendererNameKey('VALORACION'))
  })

  it('trata null y undefined como cadena vacia', () => {
    assert.equal(backendNameKey(null), '')
    assert.equal(backendNameKey(undefined), '')
    assert.equal(rendererNameKey(null), '')
    assert.equal(rendererNameKey(undefined), '')
  })
})

describe('unitCostFromPack', () => {
  it('calcula y redondea correctamente el costo por unidad', () => {
    assert.equal(unitCostFromPack(35000, 10), 3500)
    assert.equal(unitCostFromPack(35000, 30), 1167)
    assert.equal(unitCostFromPack(4500, 1000), 5)
    assert.equal(unitCostFromPack(100, 1000), 1)
    assert.equal(unitCostFromPack(0, 10), 0)
  })

  it('acepta cadenas de enteros', () => {
    assert.equal(unitCostFromPack('35000', '30'), 1167)
    assert.equal(unitCostFromPack(' 0 ', '10'), 0)
  })

  it('devuelve null para entradas invalidas', () => {
    const invalid = [
      [100, 0],
      [100, -1],
      [-100, 10],
      ['', 10],
      [100, ''],
      [null, 10],
      [100, undefined],
      ['abc', 10],
      [100, 'xyz'],
      [1.5, 10],
      ['1.5', 10],
      [100, 1.5],
      [100, '1.5'],
      [true, 10],
      [100, false],
      [NaN, 10],
      [Infinity, 10]
    ]

    for (const [cost, units] of invalid) {
      assert.equal(unitCostFromPack(cost, units), null, `(${String(cost)}, ${String(units)})`)
    }
  })
})

describe('formatQuantity', () => {
  it('muestra la unidad solo cuando es distinta de unidad', () => {
    assert.equal(formatQuantity(1500, 'mL'), '1.500 mL')
    assert.equal(formatQuantity(30, 'mL'), '30 mL')
    assert.equal(formatQuantity(30, 'unidad'), '30')
    assert.equal(formatQuantity(1500, 'unidad'), '1.500')
    assert.equal(formatQuantity(30), '30')
  })
})

describe('UNIT_OPTIONS', () => {
  it('expone unidad y mL con value y label', () => {
    assert.deepEqual(UNIT_OPTIONS, [
      { value: 'unidad', label: 'Unidad' },
      { value: 'mL', label: 'mL' }
    ])
  })
})

describe('normalize.js', () => {
  it('exporta los topes de cantidad y monto', () => {
    assert.equal(MAX_QUANTITY, 1_000_000)
    assert.equal(MAX_AMOUNT, 1_000_000_000)
  })

  it('todayLocalIso devuelve la fecha local YYYY-MM-DD', () => {
    const now = new Date()
    const expected = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    assert.equal(todayLocalIso(), expected)
  })

  it('normalizePage aplica valores por defecto y valida limites y desplazamiento', () => {
    assert.deepEqual(normalizePage(), { limit: 50, offset: 0 })
    assert.deepEqual(normalizePage({ limit: 1, offset: 0 }), { limit: 1, offset: 0 })
    assert.deepEqual(normalizePage({ limit: 200, offset: 10 }), { limit: 200, offset: 10 })

    assert.throws(
      () => normalizePage({ limit: 0 }),
      (err) =>
        err instanceof ValidationError && err.message === 'El límite debe estar entre 1 y 200.'
    )
    assert.throws(
      () => normalizePage({ limit: 201 }),
      (err) =>
        err instanceof ValidationError && err.message === 'El límite debe estar entre 1 y 200.'
    )
    assert.throws(
      () => normalizePage({ limit: 1.5 }),
      (err) =>
        err instanceof ValidationError && err.message === 'El límite debe ser un número entero.'
    )
    assert.throws(
      () => normalizePage({ offset: -1 }),
      (err) =>
        err instanceof ValidationError && err.message === 'El desplazamiento no puede ser negativo.'
    )
  })

  it('normalizePositiveQuantity valida entero, positivo y tope', () => {
    assert.equal(normalizePositiveQuantity(1, 'La cantidad'), 1)
    assert.equal(normalizePositiveQuantity('50', 'La cantidad'), 50)
    assert.equal(normalizePositiveQuantity(MAX_QUANTITY, 'La cantidad'), MAX_QUANTITY)

    assert.throws(
      () => normalizePositiveQuantity(1.5, 'La cantidad'),
      (err) =>
        err instanceof ValidationError && err.message === 'La cantidad debe ser un número entero.'
    )
    assert.throws(
      () => normalizePositiveQuantity('', 'La cantidad'),
      (err) =>
        err instanceof ValidationError && err.message === 'La cantidad debe ser un número entero.'
    )
    assert.throws(
      () => normalizePositiveQuantity(0, 'La cantidad'),
      (err) => err instanceof ValidationError && err.message === 'La cantidad debe ser mayor que 0.'
    )
    assert.throws(
      () => normalizePositiveQuantity(MAX_QUANTITY + 1, 'La cantidad'),
      (err) =>
        err instanceof ValidationError &&
        err.message === `La cantidad no puede superar ${MAX_QUANTITY}.`
    )
  })

  it('normalizeNonNegativeAmount valida entero, no negativo y tope', () => {
    assert.equal(normalizeNonNegativeAmount(0, 'El precio'), 0)
    assert.equal(normalizeNonNegativeAmount('1500', 'El precio'), 1500)
    assert.equal(normalizeNonNegativeAmount(MAX_AMOUNT, 'El precio'), MAX_AMOUNT)

    assert.throws(
      () => normalizeNonNegativeAmount(1.5, 'El precio'),
      (err) =>
        err instanceof ValidationError && err.message === 'El precio debe ser un número entero.'
    )
    assert.throws(
      () => normalizeNonNegativeAmount('', 'El precio'),
      (err) =>
        err instanceof ValidationError && err.message === 'El precio debe ser un número entero.'
    )
    assert.throws(
      () => normalizeNonNegativeAmount(-1, 'El precio'),
      (err) => err instanceof ValidationError && err.message === 'El precio no puede ser negativo.'
    )
    assert.throws(
      () => normalizeNonNegativeAmount(MAX_AMOUNT + 1, 'El precio'),
      (err) =>
        err instanceof ValidationError &&
        err.message === `El precio no puede superar ${MAX_AMOUNT}.`
    )
  })

  it('normalizeDateRange devuelve null para vacios y rechaza invalidas o from > to', () => {
    assert.deepEqual(normalizeDateRange(), { from: null, to: null })
    assert.deepEqual(normalizeDateRange({ from: '', to: null }), { from: null, to: null })
    assert.deepEqual(normalizeDateRange({ from: '2026-01-01', to: '2026-12-31' }), {
      from: '2026-01-01',
      to: '2026-12-31'
    })

    assert.throws(
      () => normalizeDateRange({ from: '2026-02-30' }),
      (err) =>
        err instanceof ValidationError &&
        err.message === 'La fecha inicial no es válida. Usa el formato YYYY-MM-DD.'
    )
    assert.throws(
      () => normalizeDateRange({ to: 'bad' }),
      (err) =>
        err instanceof ValidationError &&
        err.message === 'La fecha final no es válida. Usa el formato YYYY-MM-DD.'
    )
    assert.throws(
      () => normalizeDateRange({ from: '2026-12-10', to: '2026-12-01' }),
      (err) =>
        err instanceof ValidationError &&
        err.message === 'La fecha inicial no puede ser posterior a la fecha final.'
    )
  })

  it('normalizeReportLimit aplica defecto 10 y valida 1-100', () => {
    assert.equal(normalizeReportLimit(undefined), 10)
    assert.equal(normalizeReportLimit(1), 1)
    assert.equal(normalizeReportLimit(100), 100)

    assert.throws(
      () => normalizeReportLimit(0),
      (err) =>
        err instanceof ValidationError && err.message === 'El límite debe estar entre 1 y 100.'
    )
    assert.throws(
      () => normalizeReportLimit(101),
      (err) =>
        err instanceof ValidationError && err.message === 'El límite debe estar entre 1 y 100.'
    )
    assert.throws(
      () => normalizeReportLimit(1.5),
      (err) =>
        err instanceof ValidationError && err.message === 'El límite debe ser un número entero.'
    )
  })
})
