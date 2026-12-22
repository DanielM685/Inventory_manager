import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ValidationError, isIsoDate, toInteger } from '../backend/shared/validation.js'

describe('ValidationError', () => {
  it('es un Error con name "ValidationError" (el que revisa ipcResult.js)', () => {
    const error = new ValidationError('mensaje')
    assert.ok(error instanceof Error)
    assert.equal(error.name, 'ValidationError')
    assert.equal(error.message, 'mensaje')
  })
})

describe('toInteger', () => {
  it('acepta enteros y cadenas numericas enteras', () => {
    assert.equal(toInteger(3, 'Cantidad'), 3)
    assert.equal(toInteger('3', 'Cantidad'), 3)
    assert.equal(toInteger(0, 'Cantidad'), 0)
    assert.equal(toInteger('0', 'Cantidad'), 0)
    assert.equal(toInteger('15000', 'Precio'), 15000)
    assert.equal(toInteger(' 7 ', 'Cantidad'), 7)
    assert.equal(toInteger('+4', 'Cantidad'), 4)
    assert.equal(toInteger(3.0, 'Cantidad'), 3)
  })

  it('no valida el rango: los negativos los decide cada servicio', () => {
    assert.equal(toInteger(-2, 'Cantidad'), -2)
    assert.equal(toInteger('-2', 'Cantidad'), -2)
    assert.ok(Object.is(toInteger(-0, 'Cantidad'), 0))
    assert.ok(Object.is(toInteger('-0', 'Cantidad'), 0))
  })

  it('devuelve siempre un number', () => {
    assert.equal(typeof toInteger('42', 'Cantidad'), 'number')
  })

  const rejected = [
    1.5,
    '1.5',
    '3.0',
    '',
    '   ',
    null,
    undefined,
    true,
    false,
    NaN,
    Infinity,
    -Infinity,
    'abc',
    '3abc',
    '1e3',
    '0x10',
    '1 000',
    Number.MAX_SAFE_INTEGER + 1,
    '9007199254740993',
    [3],
    {},
    3n
  ]

  for (const value of rejected) {
    it(`rechaza ${typeof value === 'string' ? `'${value}'` : String(value)} (${typeof value})`, () => {
      assert.throws(
        () => toInteger(value, 'Cantidad'),
        (error) =>
          error instanceof ValidationError &&
          error.name === 'ValidationError' &&
          error.message === 'Cantidad debe ser un número entero.'
      )
    })
  }

  it('usa la etiqueta recibida en el mensaje', () => {
    assert.throws(() => toInteger('x', 'Precio de venta'), {
      name: 'ValidationError',
      message: 'Precio de venta debe ser un número entero.'
    })
  })
})

describe('isIsoDate', () => {
  it('acepta fechas YYYY-MM-DD validas', () => {
    for (const value of [
      '2026-12-21',
      '2026-01-01',
      '2026-12-31',
      '2024-02-29',
      '2000-02-29',
      '2026-04-30',
      '1999-11-30'
    ]) {
      assert.equal(isIsoDate(value), true, value)
    }
  })

  it('rechaza fechas de calendario imposibles', () => {
    for (const value of [
      '2026-02-29',
      '1900-02-29',
      '2026-02-30',
      '2026-04-31',
      '2026-13-01',
      '2026-00-10',
      '2026-01-00',
      '2026-01-32'
    ]) {
      assert.equal(isIsoDate(value), false, value)
    }
  })

  it('rechaza otros formatos y tipos', () => {
    for (const value of [
      '1 dic',
      '2026-1-01',
      '2026-01-1',
      '26-01-01',
      '2026/01/01',
      '01-01-2026',
      '2026-12-21T00:00:00Z',
      '2026-12-21 ',
      ' 2026-12-21',
      '',
      null,
      undefined,
      20261221,
      new Date(2026, 11, 21),
      ['2026-12-21']
    ]) {
      assert.equal(isIsoDate(value), false, String(value))
    }
  })
})
