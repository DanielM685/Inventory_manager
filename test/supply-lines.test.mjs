import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  emptySupplyLine,
  linesCost,
  linesFromItems,
  toSupplyItems
} from '../src/utils/supplyLines.js'

describe('supplyLines.js', () => {
  describe('emptySupplyLine', () => {
    it('devuelve campos de texto vacios y claves unicas', () => {
      const a = emptySupplyLine()
      const b = emptySupplyLine()
      const c = emptySupplyLine()

      assert.equal(a.product_id, '')
      assert.equal(a.quantity, '')
      assert.equal(typeof a.key, 'string')
      assert.ok(a.key.length > 0)

      const keys = new Set([a.key, b.key, c.key])
      assert.equal(keys.size, 3)
    })
  })

  describe('linesFromItems', () => {
    it('conserva product_id y quantity como texto con claves unicas', () => {
      const lines = linesFromItems([
        { product_id: 1, quantity: 10 },
        { product_id: 4, quantity: 2 }
      ])

      assert.equal(lines.length, 2)
      assert.equal(lines[0].product_id, '1')
      assert.equal(lines[0].quantity, '10')
      assert.equal(lines[1].product_id, '4')
      assert.equal(lines[1].quantity, '2')
      assert.notEqual(lines[0].key, lines[1].key)
    })

    it('maneja listas vacias o nulas', () => {
      assert.deepEqual(linesFromItems([]), [])
      assert.deepEqual(linesFromItems(null), [])
      assert.deepEqual(linesFromItems(undefined), [])
    })
  })

  describe('toSupplyItems', () => {
    it('descarta solo lineas del todo vacias y devuelve enteros', () => {
      const items = toSupplyItems([
        { key: '1', product_id: '', quantity: '' },
        { key: '2', product_id: '   ', quantity: ' ' },
        { key: '3', product_id: '5', quantity: '10' },
        { key: '4', product_id: ' 8 ', quantity: ' 3 ' }
      ])

      assert.deepEqual(items, [
        { product_id: 5, quantity: 10 },
        { product_id: 8, quantity: 3 }
      ])
    })

    it('conserva lineas a medias para que no se descarten en silencio', () => {
      const items = toSupplyItems([
        { key: '1', product_id: '5', quantity: '' },
        { key: '2', product_id: '', quantity: '4' },
        { key: '3', product_id: '5', quantity: '1.5' },
        { key: '4', product_id: '5', quantity: 'abc' },
        { key: '5', product_id: '5', quantity: '0' },
        { key: '6', product_id: '5', quantity: '-2' }
      ])

      assert.deepEqual(items, [
        { product_id: 5, quantity: '' },
        { product_id: '', quantity: 4 },
        { product_id: 5, quantity: '1.5' },
        { product_id: 5, quantity: 'abc' },
        { product_id: 5, quantity: 0 },
        { product_id: 5, quantity: -2 }
      ])
    })

    it('maneja listas vacias o nulas', () => {
      assert.deepEqual(toSupplyItems([]), [])
      assert.deepEqual(toSupplyItems(null), [])
      assert.deepEqual(toSupplyItems(undefined), [])
    })
  })

  describe('linesCost', () => {
    const products = [
      { id: 1, name: 'Gasa', unit: 'unidad', cost_price: 1000 },
      { id: 2, name: 'Vitamina C', unit: 'mL', cost_price: 350 },
      { id: 3, name: 'Insumo sin costo', unit: 'unidad', cost_price: 0 },
      { id: 4, name: 'Costo invalido', unit: 'unidad', cost_price: NaN }
    ]

    it('suma correctamente productos en unidad y en mL', () => {
      const cost = linesCost(
        [
          { key: '1', product_id: '1', quantity: '2' },
          { key: '2', product_id: '2', quantity: '10' },
          { key: '3', product_id: '3', quantity: '1' }
        ],
        products
      )

      assert.equal(cost, 5500)
    })

    it('ignora lineas vacias, a medias, no enteras, producto faltante y nunca devuelve NaN', () => {
      const cost = linesCost(
        [
          { key: '1', product_id: '', quantity: '' },
          { key: '2', product_id: '1', quantity: '' },
          { key: '3', product_id: '', quantity: '5' },
          { key: '4', product_id: '1', quantity: '1.5' },
          { key: '5', product_id: '1', quantity: 'abc' },
          { key: '6', product_id: '1', quantity: '0' },
          { key: '7', product_id: '1', quantity: '-2' },
          { key: '8', product_id: '999', quantity: '3' },
          { key: '9', product_id: '4', quantity: '2' },
          { key: '10', product_id: '2', quantity: '4' }
        ],
        products
      )

      assert.equal(cost, 1400)
      assert.equal(Number.isNaN(cost), false)
    })

    it('devuelve 0 si no hay lineas o productos validos', () => {
      assert.equal(linesCost([], products), 0)
      assert.equal(linesCost([{ key: '1', product_id: '1', quantity: '2' }], []), 0)
      assert.equal(linesCost(null, null), 0)
    })
  })
})
