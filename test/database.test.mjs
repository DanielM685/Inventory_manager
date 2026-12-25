import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import {
  CURRENT_SCHEMA_VERSION,
  closeDatabase,
  getDatabase,
  getDatabasePath,
  initDatabase,
  migrations,
  runMigrations
} from '../backend/database/database.js'
import { createTempDb, createTempDir } from './helpers/tempDb.mjs'

function userVersion(db) {
  return db.pragma('user_version', { simple: true })
}

function tableNames(db) {
  return db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .all()
    .map((row) => row.name)
    .sort()
}

function columnNames(db, table) {
  return db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .map((column) => column.name)
}

function sha256(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex')
}

const CURRENT_TABLES = [
  'movements',
  'procedure_items',
  'procedure_template_items',
  'procedure_templates',
  'procedures',
  'products',
  'sale_items',
  'sales',
  'users'
]
const FUTURE_VERSION = 99

describe('initDatabase: BD desde cero', () => {
  let tmp

  beforeEach(() => {
    tmp = createTempDb()
  })

  afterEach(() => {
    tmp.cleanup()
  })

  it('crea el esquema completo y llega a la version actual (v3)', () => {
    assert.equal(CURRENT_SCHEMA_VERSION, 3)
    assert.equal(userVersion(tmp.db), CURRENT_SCHEMA_VERSION)
    assert.deepEqual(tableNames(tmp.db), CURRENT_TABLES)
    for (const column of ['cost_price', 'sale_price', 'unit', 'is_sellable']) {
      assert.ok(columnNames(tmp.db, 'products').includes(column), column)
    }
  })

  it('activa WAL y claves foraneas', () => {
    assert.equal(tmp.db.pragma('journal_mode', { simple: true }), 'wal')
    assert.equal(tmp.db.pragma('foreign_keys', { simple: true }), 1)
  })

  it('expone la instancia y la ruta, y rechaza inicializar dos veces', () => {
    assert.equal(getDatabase(), tmp.db)
    assert.equal(getDatabasePath(), tmp.filePath)
    assert.throws(() => initDatabase(tmp.filePath), /ya esta inicializada/)
    assert.equal(getDatabase(), tmp.db)
  })

  it('volver a migrar una BD al dia no cambia nada', () => {
    runMigrations(tmp.db)
    assert.equal(userVersion(tmp.db), CURRENT_SCHEMA_VERSION)
    assert.deepEqual(tableNames(tmp.db), CURRENT_TABLES)
  })
})

describe('getDatabase / closeDatabase', () => {
  it('getDatabase y getDatabasePath lanzan un error si no hay BD inicializada', () => {
    assert.throws(() => getDatabase(), /no esta inicializada/)
    assert.throws(() => getDatabasePath(), /no esta inicializada/)
  })

  it('tras closeDatabase, getDatabase lanza un error y se puede reabrir', () => {
    const tmp = createTempDb()
    try {
      closeDatabase()
      assert.throws(() => getDatabase(), /no esta inicializada/)
      closeDatabase() // idempotente

      const reopened = initDatabase(tmp.filePath)
      assert.equal(getDatabase(), reopened)
      assert.equal(userVersion(reopened), CURRENT_SCHEMA_VERSION)
    } finally {
      tmp.cleanup()
    }
  })
})

describe('Migraciones', () => {
  let tmp
  let filePath

  beforeEach(() => {
    tmp = createTempDir()
    filePath = join(tmp.dir, 'consultorio.db')
  })

  afterEach(() => {
    closeDatabase()
    tmp.cleanup()
  })

  it('migra de v1 a la version actual conservando los datos', () => {
    const raw = new Database(filePath)
    runMigrations(raw, [migrations[0]])
    assert.equal(userVersion(raw), 1)
    assert.deepEqual(tableNames(raw), ['movements', 'products', 'users'])
    raw
      .prepare('INSERT INTO products (name, quantity, minimum_quantity) VALUES (?, ?, ?)')
      .run('Guantes', 5, 2)
    raw.prepare("INSERT INTO movements (product_id, type, quantity) VALUES (1, 'ENTRY', 5)").run()
    raw.close()

    const db = initDatabase(filePath)

    assert.equal(userVersion(db), CURRENT_SCHEMA_VERSION)
    assert.deepEqual(tableNames(db), CURRENT_TABLES)
    const product = db.prepare('SELECT * FROM products WHERE id = 1').get()
    assert.equal(product.name, 'Guantes')
    assert.equal(product.quantity, 5)
    assert.equal(product.minimum_quantity, 2)
    assert.equal(product.cost_price, 0)
    assert.equal(product.sale_price, 0)
    assert.equal(product.unit, 'unidad')
    assert.equal(product.is_sellable, 1)
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM movements').get().n, 1)
  })

  it('una migracion que falla se revierte entera: user_version no avanza y no quedan tablas parciales', () => {
    const raw = new Database(filePath)
    const failingV2 = {
      version: 2,
      run: (db) => {
        db.exec('CREATE TABLE parcial (id INTEGER PRIMARY KEY)')
        db.exec('ALTER TABLE products ADD COLUMN parcial_col INTEGER')
        throw new Error('falla inyectada')
      }
    }

    assert.throws(() => runMigrations(raw, [migrations[0], failingV2]), /falla inyectada/)

    // v1 quedo confirmada en su propia transaccion; v2 no dejo rastro.
    assert.equal(userVersion(raw), 1)
    assert.deepEqual(tableNames(raw), ['movements', 'products', 'users'])
    assert.ok(!columnNames(raw, 'products').includes('parcial_col'))

    // Con la migracion correcta, la BD termina de migrar.
    runMigrations(raw)
    assert.equal(userVersion(raw), CURRENT_SCHEMA_VERSION)
    assert.deepEqual(tableNames(raw), CURRENT_TABLES)
    raw.close()
  })

  it('si falla la primera migracion, la BD queda vacia en version 0', () => {
    const raw = new Database(filePath)
    const failingV1 = {
      version: 1,
      run: (db) => {
        db.exec('CREATE TABLE products (id INTEGER PRIMARY KEY)')
        db.exec('CREATE TABLE movements (id INTEGER PRIMARY KEY)')
        db.exec('THIS IS NOT SQL')
      }
    }

    assert.throws(() => runMigrations(raw, [failingV1]))
    assert.equal(userVersion(raw), 0)
    assert.deepEqual(tableNames(raw), [])
    raw.close()
  })

  it('rechaza versiones de migracion invalidas sin aplicar nada', () => {
    const raw = new Database(filePath)
    assert.throws(
      () => runMigrations(raw, [migrations[0], { version: 1.5, run: () => {} }]),
      /invalida/
    )
    assert.equal(userVersion(raw), 0)
    assert.deepEqual(tableNames(raw), [])
    raw.close()
  })

  it('rechaza una BD con una version de esquema futura y no la deja abierta', () => {
    const raw = new Database(filePath)
    raw.exec('CREATE TABLE futura (id INTEGER PRIMARY KEY)')
    raw.pragma(`user_version = ${FUTURE_VERSION}`)
    assert.throws(() => runMigrations(raw), /mas nueva/)
    raw.close()

    assert.throws(() => initDatabase(filePath), /version de esquema 99/)
    assert.throws(() => getDatabase(), /no esta inicializada/)

    const check = new Database(filePath, { readonly: true })
    assert.equal(userVersion(check), FUTURE_VERSION)
    assert.deepEqual(tableNames(check), ['futura'])
    check.close()
  })

  it('rechaza un archivo que no es una BD sin modificarlo ni dejarlo abierto', () => {
    writeFileSync(filePath, 'basura')
    const before = sha256(filePath)

    assert.throws(() => initDatabase(filePath))
    assert.throws(() => getDatabase(), /no esta inicializada/)

    assert.equal(sha256(filePath), before)
    assert.ok(!existsSync(`${filePath}-wal`))
  })

  it('crea la carpeta de la BD si no existe', () => {
    const nested = join(tmp.dir, 'a', 'b', 'consultorio.db')
    const db = initDatabase(nested)
    assert.ok(existsSync(nested))
    assert.equal(userVersion(db), CURRENT_SCHEMA_VERSION)
  })
})
