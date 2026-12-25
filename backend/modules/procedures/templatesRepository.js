import { getDatabase } from '../../database/database.js'

// Acceso a datos de procedure_templates/procedure_template_items (procedimientos
// frecuentes). Sin reglas de negocio: esas viven en templatesService.js.

const SELECT_ITEM = `
  SELECT
    procedure_template_items.template_id,
    procedure_template_items.product_id,
    products.name AS product_name,
    products.unit AS product_unit,
    procedure_template_items.quantity
  FROM procedure_template_items
  JOIN products ON products.id = procedure_template_items.product_id
`

export function findAll() {
  return getDatabase().prepare('SELECT * FROM procedure_templates ORDER BY name_key ASC').all()
}

export function findById(id) {
  return getDatabase().prepare('SELECT * FROM procedure_templates WHERE id = ?').get(id)
}

export function findByNameKey(nameKey) {
  return getDatabase().prepare('SELECT * FROM procedure_templates WHERE name_key = ?').get(nameKey)
}

export function findAllItems() {
  return getDatabase().prepare(`${SELECT_ITEM} ORDER BY procedure_template_items.id ASC`).all()
}

export function findItemsByTemplateId(templateId) {
  return getDatabase()
    .prepare(
      `${SELECT_ITEM}
       WHERE procedure_template_items.template_id = ?
       ORDER BY procedure_template_items.id ASC`
    )
    .all(templateId)
}

export function insert({ name, name_key, suggested_price }) {
  const result = getDatabase()
    .prepare(
      `INSERT INTO procedure_templates (name, name_key, suggested_price)
       VALUES (@name, @name_key, @suggested_price)`
    )
    .run({ name, name_key, suggested_price })

  return findById(result.lastInsertRowid)
}

// procedure_templates no tiene trigger de updated_at (a diferencia de products), asi
// que se actualiza aqui.
export function update(id, { name, name_key, suggested_price }) {
  getDatabase()
    .prepare(
      `UPDATE procedure_templates
       SET name = @name, name_key = @name_key, suggested_price = @suggested_price,
           updated_at = STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = @id`
    )
    .run({ id, name, name_key, suggested_price })

  return findById(id)
}

export function insertItem({ template_id, product_id, quantity }) {
  getDatabase()
    .prepare(
      `INSERT INTO procedure_template_items (template_id, product_id, quantity)
       VALUES (@template_id, @product_id, @quantity)`
    )
    .run({ template_id, product_id, quantity })
}

export function removeItemsByTemplateId(templateId) {
  getDatabase()
    .prepare('DELETE FROM procedure_template_items WHERE template_id = ?')
    .run(templateId)
}

// Borra el frecuente; sus insumos se borran en cascada (ON DELETE CASCADE).
export function remove(id) {
  const result = getDatabase().prepare('DELETE FROM procedure_templates WHERE id = ?').run(id)
  return result.changes > 0
}
