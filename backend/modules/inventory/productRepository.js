import { getDatabase } from '../../database/database.js'

// Acceso a datos de products. Sin reglas de negocio (ver seccion 5.1/5.2 de PROYECT_SPEC.md):
// no valida cantidades, no decide si algo "es correcto", solo lee/escribe lo que se le pide.

export function findAll() {
  return getDatabase().prepare('SELECT * FROM products ORDER BY name ASC').all()
}

export function findById(id) {
  return getDatabase().prepare('SELECT * FROM products WHERE id = ?').get(id)
}

export function search(term) {
  return getDatabase()
    .prepare('SELECT * FROM products WHERE name LIKE ? ORDER BY name ASC')
    .all(`%${term}%`)
}

export function count() {
  return getDatabase().prepare('SELECT COUNT(*) AS total FROM products').get().total
}

// Regla "stock bajo" (ver seccion 7 de PROYECT_SPEC.md): quantity <= minimum_quantity.
export function findLowStock() {
  return getDatabase()
    .prepare('SELECT * FROM products WHERE quantity <= minimum_quantity ORDER BY name ASC')
    .all()
}

export function insert({
  name,
  category,
  quantity,
  minimum_quantity,
  cost_price,
  sale_price,
  unit = 'unidad',
  is_sellable = 1
}) {
  const result = getDatabase()
    .prepare(
      `INSERT INTO products (name, category, quantity, minimum_quantity, cost_price, sale_price, unit, is_sellable)
       VALUES (@name, @category, @quantity, @minimum_quantity, @cost_price, @sale_price, @unit, @is_sellable)`
    )
    .run({
      name,
      category: category ?? null,
      quantity,
      minimum_quantity,
      cost_price,
      sale_price,
      unit,
      is_sellable
    })

  return findById(result.lastInsertRowid)
}

export function update(
  id,
  { name, category, quantity, minimum_quantity, cost_price, sale_price, unit, is_sellable }
) {
  getDatabase()
    .prepare(
      `UPDATE products
       SET name = @name, category = @category, quantity = @quantity, minimum_quantity = @minimum_quantity,
           cost_price = @cost_price, sale_price = @sale_price,
           unit = COALESCE(@unit, unit), is_sellable = COALESCE(@is_sellable, is_sellable)
       WHERE id = @id`
    )
    .run({
      id,
      name,
      category: category ?? null,
      quantity,
      minimum_quantity,
      cost_price,
      sale_price,
      unit: unit ?? null,
      is_sellable: is_sellable ?? null
    })

  return findById(id)
}

export function updateQuantity(id, quantity) {
  getDatabase().prepare('UPDATE products SET quantity = ? WHERE id = ?').run(quantity, id)
  return findById(id)
}

export function remove(id) {
  const result = getDatabase().prepare('DELETE FROM products WHERE id = ?').run(id)
  return result.changes > 0
}
