import { getDatabase } from '../../database/database.js'

// Acceso a datos de sales/sale_items. Sin reglas de negocio (ver seccion 4.5 de
// VENTAS_SPEC.md): no valida stock, no decide si algo "es correcto", solo lee/escribe
// lo que se le pide. La logica de negocio vive en salesService.js.

export function insertSale({ sale_date }) {
  const result = getDatabase().prepare('INSERT INTO sales (sale_date) VALUES (?)').run(sale_date)

  return findSaleById(result.lastInsertRowid)
}

export function findSaleById(id) {
  return getDatabase().prepare('SELECT * FROM sales WHERE id = ?').get(id)
}

// total/item_count no se guardan (ver VENTAS_SPEC.md 3.2): se calculan aqui a partir
// de sale_items para que listar ventas no requiera una consulta adicional por fila.
export function findAll() {
  return getDatabase()
    .prepare(
      `SELECT
         sales.*,
         COUNT(sale_items.id) AS item_count,
         COALESCE(SUM(sale_items.unit_price * sale_items.quantity), 0) AS total
       FROM sales
       LEFT JOIN sale_items ON sale_items.sale_id = sales.id
       GROUP BY sales.id
       ORDER BY sales.sale_date DESC, sales.created_at DESC`
    )
    .all()
}

export function findPage({ limit, offset }) {
  return getDatabase()
    .prepare(
      `SELECT
         sales.*,
         COUNT(sale_items.id) AS item_count,
         COALESCE(SUM(sale_items.unit_price * sale_items.quantity), 0) AS total
       FROM sales
       LEFT JOIN sale_items ON sale_items.sale_id = sales.id
       GROUP BY sales.id
       ORDER BY sales.sale_date DESC, sales.created_at DESC, sales.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(limit, offset)
}

export function countAll() {
  return getDatabase().prepare('SELECT COUNT(*) AS total FROM sales').get().total
}

export function insertSaleItem({
  sale_id,
  product_id,
  movement_id,
  quantity,
  unit_price,
  unit_cost
}) {
  const result = getDatabase()
    .prepare(
      `INSERT INTO sale_items (sale_id, product_id, movement_id, quantity, unit_price, unit_cost)
       VALUES (@sale_id, @product_id, @movement_id, @quantity, @unit_price, @unit_cost)`
    )
    .run({ sale_id, product_id, movement_id, quantity, unit_price, unit_cost })

  return getDatabase()
    .prepare(
      `SELECT sale_items.*, products.name AS product_name
       FROM sale_items
       JOIN products ON products.id = sale_items.product_id
       WHERE sale_items.id = ?`
    )
    .get(result.lastInsertRowid)
}

export function findItemsBySaleId(saleId) {
  return getDatabase()
    .prepare(
      `SELECT sale_items.*, products.name AS product_name
       FROM sale_items
       JOIN products ON products.id = sale_items.product_id
       WHERE sale_items.sale_id = ?
       ORDER BY sale_items.id ASC`
    )
    .all(saleId)
}

// Borra la venta; sale_items se borra en cascada (ON DELETE CASCADE, ver VENTAS_SPEC.md 3.3).
export function remove(id) {
  const result = getDatabase().prepare('DELETE FROM sales WHERE id = ?').run(id)
  return result.changes > 0
}

// --- Reportes de solo lectura (ver seccion 5 de VENTAS_SPEC.md) ---
// from/to son fechas (sale_date) en formato YYYY-MM-DD, o null para "sin limite".

export function getSummary({ from = null, to = null } = {}) {
  return getDatabase()
    .prepare(
      `SELECT
         COUNT(DISTINCT sales.id) AS sales_count,
         COALESCE(SUM(sale_items.unit_price * sale_items.quantity), 0) AS revenue,
         COALESCE(SUM(sale_items.unit_cost * sale_items.quantity), 0) AS cost,
         COALESCE(SUM((sale_items.unit_price - sale_items.unit_cost) * sale_items.quantity), 0) AS profit
       FROM sales
       JOIN sale_items ON sale_items.sale_id = sales.id
       WHERE (@from IS NULL OR sales.sale_date >= @from)
         AND (@to IS NULL OR sales.sale_date <= @to)`
    )
    .get({ from, to })
}

// metric decide el ORDER BY desde una lista fija (no se interpola texto del caller).
const TOP_PRODUCTS_ORDER_BY = {
  quantity: 'quantity_sold DESC',
  revenue: 'revenue DESC',
  profit: 'profit DESC',
  margin: 'margin DESC'
}

// margin = ganancia / ingresos de ese producto (0 si el producto no genero ingresos,
// evita division por cero cuando unit_price fue 0 en todas sus lineas).
export function getTopProducts({ from = null, to = null, metric = 'quantity', limit = 10 } = {}) {
  const orderBy = Object.hasOwn(TOP_PRODUCTS_ORDER_BY, metric)
    ? TOP_PRODUCTS_ORDER_BY[metric]
    : TOP_PRODUCTS_ORDER_BY.quantity

  return getDatabase()
    .prepare(
      `SELECT
         products.id AS product_id,
         products.name AS product_name,
         SUM(sale_items.quantity) AS quantity_sold,
         SUM(sale_items.unit_price * sale_items.quantity) AS revenue,
         SUM((sale_items.unit_price - sale_items.unit_cost) * sale_items.quantity) AS profit,
         CASE
           WHEN SUM(sale_items.unit_price * sale_items.quantity) = 0 THEN 0
           ELSE SUM((sale_items.unit_price - sale_items.unit_cost) * sale_items.quantity) * 1.0
                / SUM(sale_items.unit_price * sale_items.quantity)
         END AS margin
       FROM sale_items
       JOIN sales ON sales.id = sale_items.sale_id
       JOIN products ON products.id = sale_items.product_id
       WHERE (@from IS NULL OR sales.sale_date >= @from)
         AND (@to IS NULL OR sales.sale_date <= @to)
       GROUP BY products.id
       ORDER BY ${orderBy}
       LIMIT @limit`
    )
    .all({ from, to, limit })
}
