// BD v2 sintetica: la que deja en disco v0.1.0, con datos ficticios.
//
// El DDL es una copia LITERAL del de v0.1.0 (tag v0.1.0, backend/database/database.js),
// con la expresion de fecha ya sustituida. No se toma de `migrations` a proposito: asi las
// pruebas detectan si alguien modifica por error una migracion ya publicada. No se
// actualiza cuando cambie el esquema.
import Database from 'better-sqlite3'

const V1_DDL = `
  CREATE TABLE products (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    name              TEXT NOT NULL,
    category          TEXT,
    quantity          INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    minimum_quantity  INTEGER NOT NULL DEFAULT 0 CHECK (minimum_quantity >= 0),
    created_at        TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at        TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  -- Mantiene updated_at correcto sin depender de que cada UPDATE lo fije a mano.
  -- SQLite no re-dispara este trigger con su propio UPDATE (recursive_triggers esta OFF por defecto).
  CREATE TRIGGER trg_products_updated_at
  AFTER UPDATE ON products
  FOR EACH ROW
  BEGIN
    UPDATE products SET updated_at = STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = OLD.id;
  END;

  CREATE TABLE movements (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    type        TEXT NOT NULL CHECK (type IN ('ENTRY', 'EXIT')),
    quantity    INTEGER NOT NULL CHECK (quantity > 0),
    created_at  TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE INDEX idx_movements_product_id ON movements(product_id);

  -- Preparacion futura (ver seccion 8, tabla users). Sin interfaz todavia.
  CREATE TABLE users (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    name  TEXT NOT NULL,
    role  TEXT
  );
`

const V2_DDL = `
  ALTER TABLE products ADD COLUMN cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0);
  ALTER TABLE products ADD COLUMN sale_price INTEGER NOT NULL DEFAULT 0 CHECK (sale_price >= 0);

  -- sale_date: fecha "de negocio", editable por la doctora (la fija el service).
  -- created_at: momento real de registro, automatico e inmutable (igual que el resto de la app).
  CREATE TABLE sales (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_date   TEXT NOT NULL,
    created_at  TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  -- ON DELETE CASCADE en sale_id: una linea no tiene sentido sin su venta
  -- (a diferencia de movements, que es un historial independiente).
  -- unit_price/unit_cost son snapshots al momento de la venta, no referencias
  -- vivas a products.sale_price/cost_price (ver VENTAS_SPEC.md 3.3).
  CREATE TABLE sale_items (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_id      INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    product_id   INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    movement_id  INTEGER REFERENCES movements(id) ON DELETE RESTRICT,
    quantity     INTEGER NOT NULL CHECK (quantity > 0),
    unit_price   INTEGER NOT NULL CHECK (unit_price >= 0),
    unit_cost    INTEGER NOT NULL CHECK (unit_cost >= 0)
  );

  CREATE INDEX idx_sale_items_sale_id ON sale_items(sale_id);
  CREATE INDEX idx_sale_items_product_id ON sale_items(product_id);
`

// Fechas fijas y antiguas: si la migracion disparara trg_products_updated_at, updated_at
// cambiaria y la comparacion de filas lo detectaria.
//
// Jeringa 5ml tiene precio 0 y Gasas costo 0. La cantidad de cada producto es la suma de
// sus entradas menos sus salidas. Las salidas 6 y 7 son manuales; las demas, de ventas.
const V2_DATA = `
  INSERT INTO products
    (id, name, category, quantity, minimum_quantity, created_at, updated_at, cost_price, sale_price)
  VALUES
    (1, 'Guantes de látex', 'Insumos', 15, 3, '2026-01-05T14:00:00.000Z', '2026-02-10T15:30:00.123Z', 120, 180),
    (2, 'Jeringa 5ml', 'Insumos', 28, 5, '2026-01-05T14:01:00.000Z', '2026-02-11T09:00:00.456Z', 25, 0),
    (3, 'Gasas estériles', 'Curación', 9, 2, '2026-01-05T14:02:00.000Z', '2026-02-12T10:15:00.789Z', 0, 100),
    (4, 'Alcohol en gel', NULL, 7, 3, '2026-01-05T14:03:00.000Z', '2026-02-12T10:15:01.000Z', 90, 150),
    (5, 'Termómetro digital', 'Equipo', 4, 4, '2026-01-05T14:04:00.000Z', '2026-01-06T08:00:00.000Z', 200, 320);

  INSERT INTO movements (id, product_id, type, quantity, created_at) VALUES
    (1, 1, 'ENTRY', 20, '2026-01-06T08:00:00.000Z'),
    (2, 2, 'ENTRY', 30, '2026-01-06T08:00:01.000Z'),
    (3, 3, 'ENTRY', 10, '2026-01-06T08:00:02.000Z'),
    (4, 4, 'ENTRY', 10, '2026-01-06T08:00:03.000Z'),
    (5, 5, 'ENTRY', 4, '2026-01-06T08:00:04.000Z'),
    (6, 1, 'EXIT', 2, '2026-01-20T11:00:00.000Z'),
    (7, 2, 'EXIT', 2, '2026-01-20T11:05:00.000Z'),
    (8, 1, 'EXIT', 1, '2026-02-10T15:30:00.000Z'),
    (9, 1, 'EXIT', 2, '2026-02-12T10:15:00.000Z'),
    (10, 3, 'EXIT', 1, '2026-02-12T10:15:00.500Z'),
    (11, 4, 'EXIT', 1, '2026-02-12T10:15:00.900Z'),
    (12, 4, 'EXIT', 2, '2026-02-12T10:20:00.000Z');

  INSERT INTO sales (id, sale_date, created_at) VALUES
    (1, '2026-02-10', '2026-02-10T15:30:00.000Z'),
    (2, '2026-02-11', '2026-02-12T10:15:00.000Z'),
    (3, '2026-02-12', '2026-02-12T10:20:00.000Z');

  INSERT INTO sale_items (id, sale_id, product_id, movement_id, quantity, unit_price, unit_cost) VALUES
    (1, 1, 1, 8, 1, 180, 120),
    (2, 2, 1, 9, 2, 175, 120),
    (3, 2, 3, 10, 1, 100, 0),
    (4, 2, 4, 11, 1, 150, 90),
    (5, 3, 4, 12, 2, 150, 85);

  INSERT INTO users (id, name, role) VALUES (1, 'Usuario de prueba', NULL);
`

// Columnas de cada tabla en v2, para comparar las filas antes y despues de migrar sin
// que cuenten las columnas nuevas. sqlite_sequence guarda los contadores AUTOINCREMENT.
export const V2_COLUMNS = Object.freeze({
  products: [
    'id',
    'name',
    'category',
    'quantity',
    'minimum_quantity',
    'created_at',
    'updated_at',
    'cost_price',
    'sale_price'
  ],
  movements: ['id', 'product_id', 'type', 'quantity', 'created_at'],
  sales: ['id', 'sale_date', 'created_at'],
  sale_items: ['id', 'sale_id', 'product_id', 'movement_id', 'quantity', 'unit_price', 'unit_cost'],
  users: ['id', 'name', 'role'],
  sqlite_sequence: ['name', 'seq']
})

// Crea la BD v2 en filePath, en modo WAL como la app, y devuelve la conexion ABIERTA:
// quien la llama la cierra. Con `populate: false` queda como tras abrir v0.1.0 sin usarla.
export function openNewV2Database(filePath, { populate = true } = {}) {
  const db = new Database(filePath)
  try {
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    db.transaction(() => {
      db.exec(V1_DDL)
      db.exec(V2_DDL)
      if (populate) db.exec(V2_DATA)
      db.pragma('user_version = 2')
    })()
  } catch (error) {
    db.close()
    throw error
  }
  return db
}

// Igual, pero cierra la conexion: deja solo el archivo.
export function createV2DatabaseFile(filePath, options) {
  openNewV2Database(filePath, options).close()
}

// Todas las filas de las tablas de v2, solo con las columnas que existian en v2.
export function readV2Rows(db) {
  return Object.fromEntries(
    Object.entries(V2_COLUMNS).map(([table, columns]) => [
      table,
      db.prepare(`SELECT ${columns.join(', ')} FROM ${table} ORDER BY 1`).all()
    ])
  )
}
