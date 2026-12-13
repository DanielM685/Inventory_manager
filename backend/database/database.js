import Database from 'better-sqlite3'
import { app } from 'electron'
import { join, dirname } from 'path'
import { mkdirSync } from 'fs'

// Ubicacion del archivo segun entorno (ver seccion 8.2 de PROYECT_SPEC.md y
// Fase 7 "Sistema de backups"). Desarrollo: data/consultorio.db dentro del repo.
// Produccion: app.getPath('userData')/database/consultorio.db, que siempre es
// escribible por el usuario. El subdirectorio "database/" deja espacio, junto
// a "backups/" (ver backend/backup/backupService.js), para una estructura clara:
//   userData/
//     database/consultorio.db
//     backups/
function resolveDatabasePath() {
  if (app.isPackaged) {
    return join(app.getPath('userData'), 'database', 'consultorio.db')
  }
  return join(process.cwd(), 'data', 'consultorio.db')
}

export function getDatabasePath() {
  return resolveDatabasePath()
}

// Version de esquema esperada por el codigo actual (ver seccion 8.3).
const CURRENT_SCHEMA_VERSION = 2

// Fechas almacenadas como TEXT en formato ISO-8601 UTC (YYYY-MM-DDTHH:MM:SS.SSSZ),
// generado por SQLite con STRFTIME para no depender del reloj/formato de Node.
const ISO_NOW = "STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')"

const migrations = [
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
  }
]

function runMigrations(db) {
  const storedVersion = db.pragma('user_version', { simple: true })

  const pending = migrations
    .filter((migration) => migration.version > storedVersion)
    .sort((a, b) => a.version - b.version)

  for (const migration of pending) {
    migration.run(db)
    db.pragma(`user_version = ${migration.version}`)
  }
}

let dbInstance = null

export function getDatabase() {
  if (dbInstance) {
    return dbInstance
  }

  const dbPath = resolveDatabasePath()
  mkdirSync(dirname(dbPath), { recursive: true })

  dbInstance = new Database(dbPath)
  dbInstance.pragma('journal_mode = WAL')
  dbInstance.pragma('foreign_keys = ON')

  runMigrations(dbInstance)

  return dbInstance
}

export function closeDatabase() {
  if (dbInstance) {
    dbInstance.close()
    dbInstance = null
  }
}

export { CURRENT_SCHEMA_VERSION }
