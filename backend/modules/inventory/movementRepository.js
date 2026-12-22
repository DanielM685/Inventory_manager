import { getDatabase } from '../../database/database.js'

// Acceso a datos de movements. Sin reglas de negocio: no calcula el nuevo stock
// del producto ni valida cantidades, eso vive en inventoryService.js.

// El JOIN con products es solo para traer el nombre a mostrar en el historial
// (sigue siendo "acceso a datos", no una decision de negocio).
const SELECT_WITH_PRODUCT = `
  SELECT movements.*, products.name AS product_name
  FROM movements
  JOIN products ON products.id = movements.product_id
`

export function findAll() {
  return getDatabase().prepare(`${SELECT_WITH_PRODUCT} ORDER BY movements.created_at DESC`).all()
}

export function findByProductId(productId) {
  return getDatabase()
    .prepare(
      `${SELECT_WITH_PRODUCT} WHERE movements.product_id = ? ORDER BY movements.created_at DESC`
    )
    .all(productId)
}

export function findRecent(limit = 10) {
  return getDatabase()
    .prepare(`${SELECT_WITH_PRODUCT} ORDER BY movements.created_at DESC LIMIT ?`)
    .all(limit)
}

export function countSince(isoTimestamp) {
  return getDatabase()
    .prepare('SELECT COUNT(*) AS total FROM movements WHERE created_at >= ?')
    .get(isoTimestamp).total
}

export function findPage({ limit, offset }) {
  return getDatabase()
    .prepare(
      `${SELECT_WITH_PRODUCT} ORDER BY movements.created_at DESC, movements.id DESC LIMIT ? OFFSET ?`
    )
    .all(limit, offset)
}

export function countAll() {
  return getDatabase().prepare('SELECT COUNT(*) AS total FROM movements').get().total
}

export function insert({ product_id, type, quantity }) {
  const result = getDatabase()
    .prepare(
      `INSERT INTO movements (product_id, type, quantity)
       VALUES (@product_id, @type, @quantity)`
    )
    .run({ product_id, type, quantity })

  return getDatabase()
    .prepare(`${SELECT_WITH_PRODUCT} WHERE movements.id = ?`)
    .get(result.lastInsertRowid)
}

// Borrado de un movimiento. movements es append-only para el uso normal de la app
// (no hay UI ni IPC que llame a esto); existe unicamente para que
// backend/modules/sales/salesService.js pueda anular una venta (ver VENTAS_SPEC.md 4.4/8).
export function remove(id) {
  const result = getDatabase().prepare('DELETE FROM movements WHERE id = ?').run(id)
  return result.changes > 0
}
