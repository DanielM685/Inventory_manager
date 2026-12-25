// Migracion v2 -> v3 (contrato C8) y copia previa a la migracion (contrato C9).
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
  writeSync
} from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import {
  CURRENT_SCHEMA_VERSION,
  closeDatabase,
  getDatabase,
  initDatabase,
  migrations,
  runMigrations
} from '../backend/database/database.js'
import {
  DAMAGED_DATABASE_CODE,
  backupBeforeMigration,
  configureBackupsDir,
  createManualBackup,
  listBackups
} from '../backend/backup/backupService.js'
import { createTempDir } from './helpers/tempDb.mjs'
import { createV2DatabaseFile, openNewV2Database, readV2Rows } from './helpers/v2Db.mjs'

const PRE_MIGRATION_NAME = /^premigracion_v2_\d{4}-\d{2}-\d{2}_\d{6}(-\d+)?\.db$/
const NEW_TABLES = [
  'procedure_items',
  'procedure_template_items',
  'procedure_templates',
  'procedures'
]
const NEW_INDEXES = [
  'idx_procedure_items_movement_id',
  'idx_procedure_items_product_id',
  'idx_procedure_items_unique_product',
  'idx_procedure_templates_name_key',
  'idx_procedures_date',
  'idx_procedures_name_key',
  'idx_sale_items_movement_id',
  'idx_template_items_product_id',
  'idx_template_items_unique_product'
]

function sha256(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex')
}

function userVersion(db) {
  return db.pragma('user_version', { simple: true })
}

function withReadonly(filePath, read) {
  const db = new Database(filePath, { readonly: true, fileMustExist: true })
  try {
    return read(db)
  } finally {
    db.close()
  }
}

// Todo sqlite_master (tablas, indices y triggers) con su SQL, sin comentarios y con los
// espacios normalizados: detecta tambien cambios en los CHECK, que PRAGMA no muestra.
function schemaSql(db) {
  return db
    .prepare('SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name')
    .all()
    .map((row) => ({
      ...row,
      sql: row.sql?.replace(/--.*$/gm, '').replace(/\s+/g, ' ').trim()
    }))
}

function objectNames(db, type) {
  return db
    .prepare('SELECT name FROM sqlite_master WHERE type = ? ORDER BY name')
    .all(type)
    .map((row) => row.name)
}

function columnNames(db, table) {
  return db.pragma(`table_info(${table})`).map((column) => column.name)
}

let tmp
let databasePath
let backupsDir

beforeEach(() => {
  tmp = createTempDir('inventario-v3-')
  mkdirSync(join(tmp.dir, 'data'))
  databasePath = join(tmp.dir, 'data', 'consultorio.db')
  backupsDir = join(tmp.dir, 'backups')
  configureBackupsDir(backupsDir)
})

afterEach(() => {
  closeDatabase()
  tmp.cleanup()
})

describe('migración v2 → v3 (C8)', () => {
  it('conserva idénticas todas las filas y columnas de v2, incluido updated_at', () => {
    const v2 = openNewV2Database(databasePath)
    const before = readV2Rows(v2)
    v2.close()
    assert.equal(before.products.length, 5)
    assert.equal(before.sales.length, 3)

    const db = initDatabase(databasePath)

    assert.equal(userVersion(db), 3)
    assert.deepEqual(readV2Rows(db), before)
    assert.equal(db.pragma('integrity_check', { simple: true }), 'ok')
    assert.deepEqual(db.pragma('foreign_key_check'), [])
  })

  it('los productos existentes quedan en «unidad» y vendibles, también los de precio 0', () => {
    createV2DatabaseFile(databasePath)
    const db = initDatabase(databasePath)
    assert.deepEqual(db.prepare('SELECT DISTINCT unit, is_sellable FROM products').all(), [
      { unit: 'unidad', is_sellable: 1 }
    ])
  })

  it('crea las tablas nuevas vacías: no inserta procedimientos frecuentes', () => {
    createV2DatabaseFile(databasePath)
    const db = initDatabase(databasePath)
    for (const table of NEW_TABLES) {
      assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n, 0, table)
    }
  })

  it('el esquema migrado desde v2 es igual al creado desde cero', () => {
    const v2 = openNewV2Database(databasePath)
    const v2Tables = objectNames(v2, 'table')
    const v2Indexes = objectNames(v2, 'index')
    v2.close()
    const migrated = schemaSql(initDatabase(databasePath))
    const db = getDatabase()

    assert.deepEqual(objectNames(db, 'table'), [...v2Tables, ...NEW_TABLES].sort())
    assert.deepEqual(objectNames(db, 'index'), [...v2Indexes, ...NEW_INDEXES].sort())
    closeDatabase()

    const fresh = schemaSql(initDatabase(join(tmp.dir, 'nueva.db')))
    assert.deepEqual(migrated, fresh)
  })

  it('las migraciones 1 y 2 siguen creando el esquema de v0.1.0', () => {
    const literal = openNewV2Database(databasePath, { populate: false })
    const current = new Database(':memory:')
    try {
      runMigrations(
        current,
        migrations.filter(({ version }) => version <= 2)
      )
      assert.equal(userVersion(current), 2)
      assert.deepEqual(schemaSql(current), schemaSql(literal))
    } finally {
      current.close()
      literal.close()
    }
  })

  it('una v3 que falla al final deja la BD en v2, sin tablas ni columnas parciales', () => {
    const db = openNewV2Database(databasePath)
    try {
      const schemaBefore = schemaSql(db)
      const rowsBefore = readV2Rows(db)
      const v3 = migrations.find(({ version }) => version === 3)
      const failingV3 = {
        version: 3,
        run: (target) => {
          v3.run(target)
          throw new Error('falla inyectada')
        }
      }

      assert.throws(() => runMigrations(db, [failingV3]), /falla inyectada/)

      assert.equal(userVersion(db), 2)
      assert.deepEqual(schemaSql(db), schemaBefore)
      assert.deepEqual(readV2Rows(db), rowsBefore)
    } finally {
      db.close()
    }
  })

  it('si la v3 real falla a la mitad, initDatabase deja la BD en v2 y sin abrir', () => {
    const v2 = openNewV2Database(databasePath)
    // Choca con el tercer CREATE TABLE: antes ya se añadieron columnas y dos tablas.
    v2.exec('CREATE TABLE procedure_templates (id INTEGER PRIMARY KEY)')
    const schemaBefore = schemaSql(v2)
    const rowsBefore = readV2Rows(v2)
    v2.close()

    assert.throws(() => initDatabase(databasePath), /procedure_templates already exists/)
    assert.throws(() => getDatabase(), /no esta inicializada/)

    withReadonly(databasePath, (db) => {
      assert.equal(userVersion(db), 2)
      assert.ok(!columnNames(db, 'products').includes('unit'))
      assert.deepEqual(schemaSql(db), schemaBefore)
      assert.deepEqual(readV2Rows(db), rowsBefore)
    })
  })

  it('aplica las restricciones del esquema v3', () => {
    createV2DatabaseFile(databasePath)
    const db = initDatabase(databasePath)
    const rejects = (sql, code) => assert.throws(() => db.exec(sql), { code }, sql)
    const CHECK = 'SQLITE_CONSTRAINT_CHECK'
    const UNIQUE = 'SQLITE_CONSTRAINT_UNIQUE'

    rejects("UPDATE products SET unit = ' ' WHERE id = 1", CHECK)
    rejects('UPDATE products SET is_sellable = 2 WHERE id = 1', CHECK)

    const insertProcedure = (price) =>
      `INSERT INTO procedures (id, name, name_key, procedure_date, price)
       VALUES (1, 'Prueba', 'prueba', '2026-03-01', ${price})`
    rejects(insertProcedure(-1), CHECK)
    db.exec(insertProcedure(0))

    const insertItem = (productId, movementId) =>
      `INSERT INTO procedure_items (procedure_id, product_id, movement_id, quantity, unit_cost)
       VALUES (1, ${productId}, ${movementId}, 1, 0)`
    db.exec(insertItem(1, 6))
    rejects(insertItem(1, 7), UNIQUE) // producto repetido en el procedimiento
    rejects(insertItem(2, 6), UNIQUE) // movimiento ya vinculado

    db.exec(`INSERT INTO procedure_templates (id, name, name_key) VALUES (1, 'Prueba', 'prueba')`)
    rejects(`INSERT INTO procedure_templates (name, name_key) VALUES ('PRUEBA', 'prueba')`, UNIQUE)
    const template = db.prepare('SELECT * FROM procedure_templates').get()
    assert.equal(template.suggested_price, null)
    assert.match(template.created_at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)

    // El movimiento no se puede borrar mientras exista el procedimiento; al borrar este,
    // sus lineas desaparecen en cascada.
    assert.throws(() => db.exec('DELETE FROM movements WHERE id = 6'), /FOREIGN KEY/)
    db.exec('DELETE FROM procedures WHERE id = 1')
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM procedure_items').get().n, 0)
    db.exec('DELETE FROM movements WHERE id = 6')
  })
})

describe('copia previa a la migración (C9)', () => {
  async function withFixedDate(run) {
    const RealDate = Date
    const fixed = new RealDate(2026, 0, 2, 3, 4, 5)
    globalThis.Date = class extends RealDate {
      constructor(...args) {
        if (args.length === 0) super(fixed.getTime())
        else super(...args)
      }
    }
    try {
      return await run()
    } finally {
      globalThis.Date = RealDate
    }
  }

  // Sustituye Database.prototype.backup mientras dura `run`.
  async function withPatchedBackup(patched, run) {
    const original = Database.prototype.backup
    Database.prototype.backup = patched
    try {
      return await run()
    } finally {
      Database.prototype.backup = original
    }
  }

  function assertStillV2(rows) {
    withReadonly(databasePath, (db) => {
      assert.equal(userVersion(db), 2)
      assert.ok(!columnNames(db, 'products').includes('unit'))
      assert.deepEqual(readV2Rows(db), rows)
    })
  }

  it('copia una BD v2 con todos sus datos y sin modificar el original', async () => {
    const v2 = openNewV2Database(databasePath)
    const rows = readV2Rows(v2)
    v2.close()
    const before = sha256(databasePath)
    const { mtimeMs } = statSync(databasePath)

    const result = await backupBeforeMigration(databasePath)

    assert.match(result.fileName, PRE_MIGRATION_NAME)
    assert.deepEqual(result, {
      created: true,
      fileName: result.fileName,
      path: join(backupsDir, result.fileName),
      fromVersion: 2
    })
    assert.equal(sha256(databasePath), before)
    assert.equal(statSync(databasePath).mtimeMs, mtimeMs)
    // Solo el .db: ni -wal ni -shm de la verificacion.
    assert.deepEqual(readdirSync(backupsDir), [result.fileName])
    withReadonly(result.path, (copy) => {
      assert.equal(userVersion(copy), 2)
      assert.deepEqual(readV2Rows(copy), rows)
    })
  })

  it('copia también una BD v1', async () => {
    const v1 = new Database(databasePath)
    runMigrations(v1, [migrations[0]])
    v1.close()
    const result = await backupBeforeMigration(databasePath)
    assert.equal(result.fromVersion, 1)
    assert.match(result.fileName, /^premigracion_v1_/)
  })

  it('incluye los datos que solo estaban en el -wal', async () => {
    // Copia del .db y su -wal con la conexion abierta: el mismo estado que deja un cierre
    // inesperado de la app, con cambios confirmados que aun no estan en el .db.
    const livePath = join(tmp.dir, 'viva.db')
    const live = openNewV2Database(livePath)
    try {
      live.pragma('wal_checkpoint(TRUNCATE)')
      live.pragma('wal_autocheckpoint = 0')
      live.exec("INSERT INTO products (name, quantity) VALUES ('Solo en el wal', 7)")
      copyFileSync(livePath, databasePath)
      copyFileSync(`${livePath}-wal`, `${databasePath}-wal`)
    } finally {
      live.close()
    }

    const names = (db) =>
      db
        .prepare('SELECT name FROM products')
        .all()
        .map((row) => row.name)
    const withoutWal = join(tmp.dir, 'sin-wal.db')
    copyFileSync(databasePath, withoutWal)
    assert.ok(!withReadonly(withoutWal, names).includes('Solo en el wal'))
    const walBefore = sha256(`${databasePath}-wal`)

    const result = await backupBeforeMigration(databasePath)

    assert.ok(withReadonly(result.path, names).includes('Solo en el wal'))
    assert.equal(sha256(`${databasePath}-wal`), walBefore)
    assert.ok(names(initDatabase(databasePath)).includes('Solo en el wal'))
  })

  it('se crea aunque haya un backup reciente', async () => {
    createV2DatabaseFile(databasePath)
    mkdirSync(backupsDir)
    writeFileSync(join(backupsDir, 'backup_2026-01-01_120000.db'), 'reciente')
    assert.equal((await backupBeforeMigration(databasePath)).created, true)
  })

  it('no se repite cuando la BD ya está en v3', async () => {
    createV2DatabaseFile(databasePath)
    const first = await backupBeforeMigration(databasePath)
    initDatabase(databasePath)
    closeDatabase()

    assert.deepEqual(await backupBeforeMigration(databasePath), { created: false })
    assert.deepEqual(readdirSync(backupsDir), [first.fileName])
  })

  it('no hace nada sin archivo, con una BD vacía, en v3 o de una versión futura', async () => {
    // Con la carpeta de backups inutilizable: si no hay nada que copiar, no estorba.
    writeFileSync(backupsDir, 'no es una carpeta')

    assert.deepEqual(await backupBeforeMigration(databasePath), { created: false })
    assert.equal(existsSync(databasePath), false)

    writeFileSync(databasePath, '')
    assert.deepEqual(await backupBeforeMigration(databasePath), { created: false })

    for (const version of [CURRENT_SCHEMA_VERSION, CURRENT_SCHEMA_VERSION + 1]) {
      const filePath = join(tmp.dir, `v${version}.db`)
      const db = new Database(filePath)
      runMigrations(db)
      db.pragma(`user_version = ${version}`)
      db.close()
      assert.deepEqual(await backupBeforeMigration(filePath), { created: false }, `v${version}`)
    }
  })

  it('añade el sufijo -2 y nunca sobrescribe una copia existente', async () => {
    createV2DatabaseFile(databasePath)
    mkdirSync(backupsDir)
    const taken = join(backupsDir, 'premigracion_v2_2026-01-02_030405.db')
    writeFileSync(taken, 'previa')

    const results = await withFixedDate(() =>
      Promise.all([backupBeforeMigration(databasePath), backupBeforeMigration(databasePath)])
    )

    assert.deepEqual(
      results.map((result) => result.fileName),
      ['premigracion_v2_2026-01-02_030405-2.db', 'premigracion_v2_2026-01-02_030405-3.db']
    )
    assert.equal(readFileSync(taken, 'utf8'), 'previa')
  })

  it('comparte la cola con las demás operaciones', async () => {
    createV2DatabaseFile(databasePath)
    initDatabase(join(tmp.dir, 'otra.db'))

    const originalBackup = Database.prototype.backup
    let running = 0
    let maxRunning = 0
    await withPatchedBackup(
      async function (...args) {
        running += 1
        maxRunning = Math.max(maxRunning, running)
        try {
          return await originalBackup.apply(this, args)
        } finally {
          running -= 1
        }
      },
      () =>
        Promise.all([
          createManualBackup(),
          backupBeforeMigration(databasePath),
          createManualBackup()
        ])
    )

    assert.equal(maxRunning, 1)
    assert.equal(readdirSync(backupsDir).length, 3)
  })

  it('si la carpeta de backups no se puede usar, falla y la BD sigue en v2', async () => {
    const v2 = openNewV2Database(databasePath)
    const rows = readV2Rows(v2)
    v2.close()
    const before = sha256(databasePath)
    writeFileSync(backupsDir, 'no es una carpeta')

    await assert.rejects(() => backupBeforeMigration(databasePath), { code: 'EEXIST' })

    assert.equal(sha256(databasePath), before)
    assertStillV2(rows)

    // Un fallo no corta la cola ni deja la BD bloqueada: al arreglarlo, funciona.
    configureBackupsDir(join(tmp.dir, 'backups-ok'))
    assert.equal((await backupBeforeMigration(databasePath)).created, true)
  })

  it('si la copia se interrumpe, borra el archivo parcial', async () => {
    createV2DatabaseFile(databasePath)
    const before = sha256(databasePath)

    await withPatchedBackup(
      async (destination) => {
        writeFileSync(destination, 'copia a medias')
        writeFileSync(`${destination}-journal`, 'x')
        throw Object.assign(new Error('database or disk is full'), { code: 'SQLITE_FULL' })
      },
      () => assert.rejects(() => backupBeforeMigration(databasePath), { code: 'SQLITE_FULL' })
    )

    assert.deepEqual(readdirSync(backupsDir), [])
    assert.equal(sha256(databasePath), before)
  })

  // Otro proceso, como la app, que muere a la fuerza con la copia a medio escribir.
  function runInterruptedBackup() {
    const script = `
      import { writeFileSync } from 'node:fs'
      import Database from 'better-sqlite3'
      import { backupBeforeMigration, configureBackupsDir } from './backend/backup/backupService.js'
      const [databasePath, backupsDir] = process.argv.slice(-2)
      Database.prototype.backup = async (destination) => {
        for (const suffix of ['', '-journal', '-wal', '-shm']) {
          writeFileSync(destination + suffix, 'copia a medias')
        }
        process.kill(process.pid, 'SIGKILL')
      }
      configureBackupsDir(backupsDir)
      await backupBeforeMigration(databasePath)
      console.log('no se interrumpió')
    `
    const child = spawnSync(
      process.execPath,
      ['--input-type=module', '-e', script, '--', databasePath, backupsDir],
      { encoding: 'utf8' }
    )
    assert.equal(child.stdout, '', child.stderr)
    assert.equal(child.stderr, '')
  }

  it('una copia interrumpida no deja ningún premigracion_*.db y el arranque siguiente la limpia', async () => {
    createV2DatabaseFile(databasePath)

    runInterruptedBackup()

    const leftovers = readdirSync(backupsDir)
    assert.equal(leftovers.length, 4)
    assert.deepEqual(
      leftovers.filter((name) => /^(premigracion_|backup_)|\.db$/.test(name)),
      []
    )
    assert.deepEqual(listBackups(), [])

    const result = await backupBeforeMigration(databasePath)
    assert.match(result.fileName, PRE_MIGRATION_NAME)
    assert.deepEqual(readdirSync(backupsDir), [result.fileName])
  })

  it('la limpieza no toca copias verificadas ni archivos ajenos', async () => {
    createV2DatabaseFile(databasePath)
    mkdirSync(backupsDir)
    const stale = '.premigracion-123-0123456789ab.tmp'
    const kept = [
      'backup_2026-01-01_120000.db',
      'premigracion_v1_2026-01-01_120000.db',
      'premigracion_v2_2026-01-01_120000.db',
      'premigracion_v2_2026-01-01_120000-2.db',
      'premigracion_v2_2026-01-01_120000.db-journal',
      '.export-123-0123456789ab.tmp',
      '.restore-123-0123456789ab.tmp',
      '.premigracion-123-0123456789ab.tmp.db',
      '.premigracion-123-0123456789ab.tmp-otro',
      '.premigracion-123-0123456789.tmp',
      'premigracion-123-0123456789ab.tmp',
      'x.premigracion-123-0123456789ab.tmp',
      'notas.txt'
    ]
    for (const name of [...kept, stale, `${stale}-journal`]) {
      writeFileSync(join(backupsDir, name), name)
    }

    const { fileName } = await backupBeforeMigration(databasePath)

    assert.deepEqual(readdirSync(backupsDir).sort(), [...kept, fileName].sort())
    for (const name of kept) {
      assert.equal(readFileSync(join(backupsDir, name), 'utf8'), name)
    }
  })

  it('un fallo al limpiar un temporal no impide crear la copia', async () => {
    createV2DatabaseFile(databasePath)
    // Una carpeta con ese nombre no se puede borrar como archivo.
    const blocked = '.premigracion-123-0123456789ab.tmp'
    const removable = '.premigracion-456-0123456789ab.tmp'
    mkdirSync(join(backupsDir, blocked), { recursive: true })
    writeFileSync(join(backupsDir, removable), 'x')

    const { created, fileName } = await backupBeforeMigration(databasePath)

    assert.equal(created, true)
    assert.deepEqual(readdirSync(backupsDir).sort(), [blocked, fileName].sort())
  })

  it('si la migración falla varias veces, se conservan todas las copias verificadas', async () => {
    const v2 = openNewV2Database(databasePath)
    v2.exec('CREATE TABLE procedures (id INTEGER PRIMARY KEY)')
    v2.close()

    const names = []
    for (let attempt = 0; attempt < 3; attempt += 1) {
      names.push((await backupBeforeMigration(databasePath)).fileName)
      assert.throws(() => initDatabase(databasePath), /procedures already exists/)
    }

    assert.equal(new Set(names).size, 3)
    assert.deepEqual(readdirSync(backupsDir).sort(), names.sort())
  })

  it('si la copia no tiene la versión esperada, la borra y falla', async () => {
    createV2DatabaseFile(databasePath)

    await withPatchedBackup(
      async (destination) => {
        const other = new Database(destination)
        runMigrations(other, [migrations[0]])
        other.close()
      },
      () => assert.rejects(() => backupBeforeMigration(databasePath), /versión 1 .* la 2/)
    )

    assert.deepEqual(readdirSync(backupsDir), [])
  })

  it('una BD v2 dañada falla la verificación: sin copia y sin tocar el archivo', async () => {
    const v2 = openNewV2Database(databasePath)
    const pageSize = v2.pragma('page_size', { simple: true })
    const { rootpage } = v2
      .prepare("SELECT rootpage FROM sqlite_master WHERE name = 'movements'")
      .get()
    v2.close()
    const fd = openSync(databasePath, 'r+')
    writeSync(fd, Buffer.alloc(pageSize, 0xff), 0, pageSize, (rootpage - 1) * pageSize)
    closeSync(fd)
    const before = sha256(databasePath)

    await assert.rejects(() => backupBeforeMigration(databasePath), {
      code: DAMAGED_DATABASE_CODE,
      message: /está dañado o no es válido/
    })

    assert.deepEqual(readdirSync(backupsDir), [])
    assert.equal(sha256(databasePath), before)
  })

  it('un archivo que no es una BD falla con un mensaje claro y no se modifica', async () => {
    writeFileSync(databasePath, 'esto no es una base de datos')
    const before = sha256(databasePath)

    await assert.rejects(() => backupBeforeMigration(databasePath), {
      code: DAMAGED_DATABASE_CODE,
      message: /está dañado o no es válido/
    })

    assert.equal(sha256(databasePath), before)
    assert.deepEqual(readdirSync(join(tmp.dir, 'data')), ['consultorio.db'])
    assert.equal(existsSync(backupsDir), false)
  })
})
