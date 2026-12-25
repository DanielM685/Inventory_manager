import { getDatabase } from '../../database/database.js'

// Acceso a datos de procedures/procedure_items. Sin reglas de negocio: no valida
// stock ni nombres, solo lee/escribe lo que se le pide. La logica vive en
// proceduresService.js (ver PROCEDIMIENTOS_SPEC.md 7.1).

// Una fila por procedimiento con su costo ya sumado. El costo sale de subconsultas y
// no de un JOIN con procedure_items: el JOIN repetiria `price` una vez por insumo y
// omitiria los procedimientos sin insumos (ver PROCEDIMIENTOS_SPEC.md 5.2).
const PROCEDURES_WITH_COST = `
  SELECT
    procedures.id,
    procedures.name,
    procedures.name_key,
    procedures.procedure_date,
    procedures.price,
    procedures.created_at,
    (SELECT COUNT(*) FROM procedure_items
     WHERE procedure_items.procedure_id = procedures.id) AS item_count,
    COALESCE((SELECT SUM(procedure_items.quantity * procedure_items.unit_cost)
              FROM procedure_items
              WHERE procedure_items.procedure_id = procedures.id), 0) AS cost,
    EXISTS (SELECT 1 FROM procedure_items
            WHERE procedure_items.procedure_id = procedures.id
              AND procedure_items.unit_cost = 0) AS missing_cost
  FROM procedures
`

const SELECT_PROCEDURE = `
  WITH per_procedure AS (${PROCEDURES_WITH_COST})
  SELECT *, price - cost AS profit FROM per_procedure
`

const SELECT_ITEM = `
  SELECT
    procedure_items.*,
    products.name AS product_name,
    products.unit AS product_unit
  FROM procedure_items
  JOIN products ON products.id = procedure_items.product_id
`

export function insertProcedure({ name, name_key, procedure_date, price }) {
  const result = getDatabase()
    .prepare(
      `INSERT INTO procedures (name, name_key, procedure_date, price)
       VALUES (@name, @name_key, @procedure_date, @price)`
    )
    .run({ name, name_key, procedure_date, price })

  return findById(result.lastInsertRowid)
}

export function findById(id) {
  return getDatabase().prepare(`${SELECT_PROCEDURE} WHERE id = ?`).get(id)
}

export function findLatestByNameKey(nameKey) {
  return getDatabase()
    .prepare('SELECT * FROM procedures WHERE name_key = ? ORDER BY id DESC LIMIT 1')
    .get(nameKey)
}

export function findPage({ limit, offset }) {
  return getDatabase()
    .prepare(
      `${SELECT_PROCEDURE}
       ORDER BY procedure_date DESC, created_at DESC, id DESC
       LIMIT ? OFFSET ?`
    )
    .all(limit, offset)
}

export function countAll() {
  return getDatabase().prepare('SELECT COUNT(*) AS total FROM procedures').get().total
}

export function insertItem({ procedure_id, product_id, movement_id, quantity, unit_cost }) {
  const result = getDatabase()
    .prepare(
      `INSERT INTO procedure_items (procedure_id, product_id, movement_id, quantity, unit_cost)
       VALUES (@procedure_id, @product_id, @movement_id, @quantity, @unit_cost)`
    )
    .run({ procedure_id, product_id, movement_id, quantity, unit_cost })

  return getDatabase()
    .prepare(`${SELECT_ITEM} WHERE procedure_items.id = ?`)
    .get(result.lastInsertRowid)
}

export function findItemsByProcedureId(procedureId) {
  return getDatabase()
    .prepare(
      `${SELECT_ITEM} WHERE procedure_items.procedure_id = ? ORDER BY procedure_items.id ASC`
    )
    .all(procedureId)
}

// Da el mismo nombre y clave a los procedimientos con la clave anterior y a los que ya
// tenian la nueva (ver la invariante de PROCEDIMIENTOS_SPEC.md 5.4). Las dos claves
// pueden ser iguales. No toca montos ni cantidades.
export function renameByNameKey(previousNameKey, { name, name_key }) {
  getDatabase()
    .prepare(
      `UPDATE procedures SET name = @name, name_key = @name_key
       WHERE name_key IN (@previousNameKey, @name_key)`
    )
    .run({ previousNameKey, name, name_key })
}

// Borra el procedimiento; procedure_items se borra en cascada (ON DELETE CASCADE).
export function remove(id) {
  const result = getDatabase().prepare('DELETE FROM procedures WHERE id = ?').run(id)
  return result.changes > 0
}

// --- Reportes de solo lectura (ver PROCEDIMIENTOS_SPEC.md 5.2) ---
// from/to son fechas (procedure_date) en formato YYYY-MM-DD, o null para "sin limite".

const IN_DATE_RANGE = `
  (@from IS NULL OR procedures.procedure_date >= @from)
  AND (@to IS NULL OR procedures.procedure_date <= @to)
`

export function getSummary({ from = null, to = null } = {}) {
  return getDatabase()
    .prepare(
      `WITH per_procedure AS (${PROCEDURES_WITH_COST} WHERE ${IN_DATE_RANGE})
       SELECT
         COUNT(*) AS count,
         COALESCE(SUM(price = 0), 0) AS courtesy_count,
         COALESCE(SUM(CASE WHEN price = 0 THEN cost ELSE 0 END), 0) AS courtesy_cost,
         COALESCE(SUM(price), 0) AS revenue,
         COALESCE(SUM(cost), 0) AS cost,
         COALESCE(SUM(price - cost), 0) AS profit,
         COALESCE(SUM(missing_cost), 0) AS missing_cost_count
       FROM per_procedure`
    )
    .get({ from, to })
}

// metric decide el ORDER BY desde una lista fija (no se interpola texto del caller).
// name_key y product_id son unicos por fila, asi que el desempate es estable.
const TOP_PROCEDURES_ORDER_BY = {
  count: 'count DESC, name_key ASC',
  revenue: 'revenue DESC, name_key ASC',
  profit: 'profit DESC, name_key ASC',
  margin: 'margin IS NULL ASC, margin DESC, name_key ASC'
}

const SUPPLY_USAGE_ORDER_BY = {
  cost: 'cost DESC, product_name ASC, product_id ASC',
  procedures: 'procedure_count DESC, product_name ASC, product_id ASC'
}

function pickOrderBy(options, metric, fallback) {
  return Object.hasOwn(options, metric) ? options[metric] : options[fallback]
}

// MAX(name) solo elige un valor: todos los de una misma name_key tienen el mismo name.
export function getTopProcedures({ from = null, to = null, metric = 'count', limit = 10 } = {}) {
  const orderBy = pickOrderBy(TOP_PROCEDURES_ORDER_BY, metric, 'count')

  return getDatabase()
    .prepare(
      `WITH per_procedure AS (${PROCEDURES_WITH_COST} WHERE ${IN_DATE_RANGE}),
       per_name AS (
         SELECT
           name_key,
           MAX(name) AS name,
           COUNT(*) AS count,
           SUM(price = 0) AS courtesy_count,
           SUM(price) AS revenue,
           SUM(cost) AS cost,
           SUM(price - cost) AS profit
         FROM per_procedure
         GROUP BY name_key
       )
       SELECT
         *,
         CASE WHEN revenue = 0 THEN NULL ELSE profit * 1.0 / revenue END AS margin
       FROM per_name
       ORDER BY ${orderBy}
       LIMIT @limit`
    )
    .all({ from, to, limit })
}

// Aqui si se une con procedure_items, porque no interviene procedures.price.
export function getSupplyUsage({ from = null, to = null, metric = 'cost', limit = 10 } = {}) {
  const orderBy = pickOrderBy(SUPPLY_USAGE_ORDER_BY, metric, 'cost')

  return getDatabase()
    .prepare(
      `SELECT
         products.id AS product_id,
         products.name AS product_name,
         products.unit AS product_unit,
         SUM(procedure_items.quantity) AS quantity_used,
         COUNT(DISTINCT procedure_items.procedure_id) AS procedure_count,
         SUM(procedure_items.quantity * procedure_items.unit_cost) AS cost,
         MAX(procedure_items.unit_cost = 0) AS missing_cost
       FROM procedure_items
       JOIN procedures ON procedures.id = procedure_items.procedure_id
       JOIN products ON products.id = procedure_items.product_id
       WHERE ${IN_DATE_RANGE}
       GROUP BY products.id
       ORDER BY ${orderBy}
       LIMIT @limit`
    )
    .all({ from, to, limit })
}
