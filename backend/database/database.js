import Database from 'better-sqlite3'
import { dirname } from 'path'
import { mkdirSync } from 'fs'

// Este modulo no conoce Electron (contrato C1 de ROADMAP.md): la ruta del archivo
// la decide electron/main.js y la recibe initDatabase(filePath). Asi el backend se
// puede usar y probar fuera del proceso Main.
//
// Rutas actuales (calculadas en electron/main.js, ver seccion 8.2 de PROYECT_SPEC.md):
//   Desarrollo: process.cwd()/data/consultorio.db
//   Produccion: app.getPath('userData')/database/consultorio.db

// Version de esquema esperada por el codigo actual (ver seccion 8.3).
export const CURRENT_SCHEMA_VERSION = 3

// Fechas almacenadas como TEXT en formato ISO-8601 UTC (YYYY-MM-DDTHH:MM:SS.SSSZ),
// generado por SQLite con STRFTIME para no depender del reloj/formato de Node.
const ISO_NOW = "STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')"

// Lista ordenada de migraciones. Se exporta (congelada) solo para que las pruebas
// puedan reconstruir versiones intermedias del esquema, p. ej. una BD en v1.
export const migrations = Object.freeze([
  {
    version: 1,
    run: (db) => {
      db.exec(`
        CREATE TABLE products (
          id                INTEGER PRIMARY KEY AUTOINCREMENT,
          name              TEXT NOT NULL,
          category          TEXT,
          quantity          INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
          minimum_quantity  INTEGER NOT NULL DEFAULT 0 CHECK (minimum_quantity >= 0),
          created_at        TEXT NOT NULL DEFAULT (${ISO_NOW}),
          updated_at        TEXT NOT NULL DEFAULT (${ISO_NOW})
        );

        -- Mantiene updated_at correcto sin depender de que cada UPDATE lo fije a mano.
        -- SQLite no re-dispara este trigger con su propio UPDATE (recursive_triggers esta OFF por defecto).
        CREATE TRIGGER trg_products_updated_at
        AFTER UPDATE ON products
        FOR EACH ROW
        BEGIN
          UPDATE products SET updated_at = ${ISO_NOW} WHERE id = OLD.id;
        END;

        CREATE TABLE movements (
          id          INTEGER PRIMARY KEY AUTOINCREMENT,
          product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
          type        TEXT NOT NULL CHECK (type IN ('ENTRY', 'EXIT')),
          quantity    INTEGER NOT NULL CHECK (quantity > 0),
          created_at  TEXT NOT NULL DEFAULT (${ISO_NOW})
        );

        CREATE INDEX idx_movements_product_id ON movements(product_id);

        -- Preparacion futura (ver seccion 8, tabla users). Sin interfaz todavia.
        CREATE TABLE users (
          id    INTEGER PRIMARY KEY AUTOINCREMENT,
          name  TEXT NOT NULL,
          role  TEXT
        );
      `)
    }
  },
  {
    // Dominio "sales" (ver VENTAS_SPEC.md). products gana precio/costo actuales;
    // sales/sale_items son nuevas. movements NO se toca (ver VENTAS_SPEC.md 2.2/2.3):
    // el vinculo vive en sale_items.movement_id, nunca al reves.
    version: 2,
    run: (db) => {
      db.exec(`
        ALTER TABLE products ADD COLUMN cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0);
        ALTER TABLE products ADD COLUMN sale_price INTEGER NOT NULL DEFAULT 0 CHECK (sale_price >= 0);

        -- sale_date: fecha "de negocio", editable por la doctora (la fija el service).
        -- created_at: momento real de registro, automatico e inmutable (igual que el resto de la app).
        CREATE TABLE sales (
          id          INTEGER PRIMARY KEY AUTOINCREMENT,
          sale_date   TEXT NOT NULL,
          created_at  TEXT NOT NULL DEFAULT (${ISO_NOW})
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
      `)
    }
  },
  {
    // Dominio "procedures" y unidad / venta suelta en products (contrato C8). El SQL es
    // literalmente el de PROCEDIMIENTOS_SPEC.md seccion 4. Solo añade: reconstruir sales,
    // products o movements aqui borraria sale_items en cascada (ver seccion 6.1).
    version: 3,
    run: (db) => {
      db.exec(`
        ALTER TABLE products ADD COLUMN unit TEXT NOT NULL DEFAULT 'unidad' CHECK (length(trim(unit)) > 0);
        ALTER TABLE products ADD COLUMN is_sellable INTEGER NOT NULL DEFAULT 1 CHECK (is_sellable IN (0, 1));

        CREATE TABLE procedures (
          id              INTEGER PRIMARY KEY AUTOINCREMENT,
          name            TEXT NOT NULL CHECK (length(trim(name)) > 0),
          name_key        TEXT NOT NULL CHECK (length(name_key) > 0),
          procedure_date  TEXT NOT NULL,
          price           INTEGER NOT NULL CHECK (price >= 0),
          created_at      TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
        );

        CREATE TABLE procedure_items (
          id            INTEGER PRIMARY KEY AUTOINCREMENT,
          procedure_id  INTEGER NOT NULL REFERENCES procedures(id) ON DELETE CASCADE,
          product_id    INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
          movement_id   INTEGER NOT NULL REFERENCES movements(id) ON DELETE RESTRICT,
          quantity      INTEGER NOT NULL CHECK (quantity > 0),
          unit_cost     INTEGER NOT NULL CHECK (unit_cost >= 0)
        );

        CREATE TABLE procedure_templates (
          id               INTEGER PRIMARY KEY AUTOINCREMENT,
          name             TEXT NOT NULL CHECK (length(trim(name)) > 0),
          name_key         TEXT NOT NULL CHECK (length(name_key) > 0),
          suggested_price  INTEGER CHECK (suggested_price IS NULL OR suggested_price >= 0),
          created_at       TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')),
          updated_at       TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
        );

        CREATE TABLE procedure_template_items (
          id           INTEGER PRIMARY KEY AUTOINCREMENT,
          template_id  INTEGER NOT NULL REFERENCES procedure_templates(id) ON DELETE CASCADE,
          product_id   INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
          quantity     INTEGER NOT NULL CHECK (quantity > 0)
        );

        CREATE INDEX idx_procedures_date ON procedures(procedure_date);
        CREATE INDEX idx_procedures_name_key ON procedures(name_key);
        CREATE UNIQUE INDEX idx_procedure_items_unique_product ON procedure_items(procedure_id, product_id);
        CREATE INDEX idx_procedure_items_product_id ON procedure_items(product_id);
        CREATE UNIQUE INDEX idx_procedure_items_movement_id ON procedure_items(movement_id);
        CREATE UNIQUE INDEX idx_procedure_templates_name_key ON procedure_templates(name_key);
        CREATE UNIQUE INDEX idx_template_items_unique_product ON procedure_template_items(template_id, product_id);
        CREATE INDEX idx_template_items_product_id ON procedure_template_items(product_id);
        CREATE INDEX idx_sale_items_movement_id ON sale_items(movement_id);
      `)
    }
  }
])

// Aplica, en orden, las migraciones de `list` con version mayor que la guardada en
// PRAGMA user_version. Cada migracion corre en su propia transaccion junto con el
// cambio de user_version: si falla, se revierte entera (ni tablas parciales ni
// version adelantada) y las migraciones anteriores ya confirmadas se conservan.
// Una BD con user_version mayor que CURRENT_SCHEMA_VERSION la creo una version mas
// nueva de la app: se rechaza sin tocarla.
export function runMigrations(db, list = migrations) {
  const storedVersion = db.pragma('user_version', { simple: true })

  if (storedVersion > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `La base de datos tiene la version de esquema ${storedVersion}, mas nueva que la ` +
        `soportada por esta aplicacion (${CURRENT_SCHEMA_VERSION}). Actualiza la aplicacion.`
    )
  }

  for (const migration of list) {
    if (!Number.isSafeInteger(migration.version) || migration.version < 1) {
      throw new Error(`Version de migracion invalida: ${migration.version}`)
    }
  }

  const pending = list
    .filter((migration) => migration.version > storedVersion)
    .sort((a, b) => a.version - b.version)

  for (const migration of pending) {
    const apply = db.transaction(() => {
      migration.run(db)
      db.pragma(`user_version = ${migration.version}`)
    })
    apply()
  }
}

let dbInstance = null
let dbPath = null

// Abre (o crea) la BD en filePath, activa WAL y claves foraneas y migra. La
// instancia solo queda disponible para getDatabase() si todo termina bien; si algo
// falla (archivo corrupto, version futura, migracion con error) se cierra el
// handle y se relanza el error, sin dejar una conexion a medias.
export function initDatabase(filePath) {
  if (dbInstance) {
    throw new Error('La base de datos ya esta inicializada. Llama a closeDatabase() antes.')
  }
  if (typeof filePath !== 'string' || filePath.trim() === '') {
    throw new Error('initDatabase(filePath) requiere la ruta del archivo de la base de datos.')
  }

  mkdirSync(dirname(filePath), { recursive: true })

  const db = new Database(filePath)
  try {
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    runMigrations(db)
  } catch (error) {
    db.close()
    throw error
  }

  dbInstance = db
  dbPath = filePath
  return dbInstance
}

export function getDatabase() {
  if (!dbInstance) {
    throw new Error('La base de datos no esta inicializada. Llama a initDatabase(filePath) antes.')
  }
  return dbInstance
}

// Ruta del archivo de la BD abierta. Lanza un error si no esta inicializada.
export function getDatabasePath() {
  if (!dbInstance) {
    throw new Error('La base de datos no esta inicializada. Llama a initDatabase(filePath) antes.')
  }
  return dbPath
}

export function closeDatabase() {
  if (dbInstance) {
    dbInstance.close()
    dbInstance = null
    dbPath = null
  }
}
