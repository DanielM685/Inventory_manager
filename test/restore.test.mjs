import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import fs, { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import {
  CURRENT_SCHEMA_VERSION,
  getDatabase,
  getDatabasePath,
  initDatabase,
  migrations,
  runMigrations
} from '../backend/database/database.js'
import {
  backupBeforeMigration,
  configureBackupsDir,
  createManualBackup,
  exportDatabaseCopy,
  listBackups,
  resolveBackupFilePath,
  restoreBackup,
  restoreFromExternalFile
} from '../backend/backup/backupService.js'
import { createTempDb, createTempDir } from './helpers/tempDb.mjs'
import { createV2DatabaseFile, openNewV2Database, readV2Rows } from './helpers/v2Db.mjs'

const isValidationError = { name: 'ValidationError' }

function insertProduct(db, name) {
  db.prepare('INSERT INTO products (name, quantity) VALUES (?, 1)').run(name)
}

function productNames(db) {
  return db
    .prepare('SELECT name FROM products ORDER BY id')
    .all()
    .map((row) => row.name)
}

function readProductNames(filePath) {
  const db = new Database(filePath, { readonly: true, fileMustExist: true })
  try {
    return productNames(db)
  } finally {
    db.close()
  }
}

// BD independiente (no la de la app) con las migraciones indicadas.
function buildDatabaseFile(filePath, { list = migrations, userVersion, setup } = {}) {
  const db = new Database(filePath)
  try {
    runMigrations(db, list)
    setup?.(db)
    if (userVersion !== undefined) db.pragma(`user_version = ${userVersion}`)
  } finally {
    db.close()
  }
}

describe('restauración y exportación (C5)', () => {
  let tmp
  let backupsTmp
  let backupsDir
  let outsideTmp

  beforeEach(() => {
    tmp = createTempDb()
    backupsTmp = createTempDir('inventario-backups-')
    outsideTmp = createTempDir('inventario-externo-')
    backupsDir = backupsTmp.dir
    configureBackupsDir(backupsDir)
  })

  afterEach(() => {
    tmp.cleanup()
    backupsTmp.cleanup()
    outsideTmp.cleanup()
  })

  // Solo la BD y, si acaso, sus -wal/-shm: ningún temporal de restauración.
  function assertNoTempFilesInDbDir() {
    const leftovers = readdirSync(tmp.dir).filter((name) => name.endsWith('.tmp'))
    assert.deepEqual(leftovers, [])
  }

  it('una copia válida reemplaza los datos', async () => {
    insertProduct(getDatabase(), 'Guantes')
    const { fileName } = await createManualBackup()
    insertProduct(getDatabase(), 'Jeringas')

    const result = await restoreBackup(fileName)

    assert.equal(result.restored, true)
    // Tras restaurar la BD queda cerrada hasta que la app se reinicia.
    assert.throws(() => getDatabase(), /no esta inicializada/)
    assert.equal(existsSync(`${tmp.filePath}-wal`), false)
    assertNoTempFilesInDbDir()

    initDatabase(tmp.filePath)
    assert.deepEqual(productNames(getDatabase()), ['Guantes'])
  })

  it('crea el backup de seguridad con los datos previos a restaurar', async () => {
    insertProduct(getDatabase(), 'Guantes')
    const { fileName } = await createManualBackup()
    insertProduct(getDatabase(), 'Jeringas')

    const { safetyBackup } = await restoreBackup(fileName)

    assert.match(safetyBackup.fileName, /^backup_\d{4}-\d{2}-\d{2}_\d{6}(-\d+)?\.db$/)
    assert.notEqual(safetyBackup.fileName, fileName)
    assert.equal(
      listBackups().some((entry) => entry.fileName === safetyBackup.fileName),
      true
    )
    assert.deepEqual(readProductNames(safetyBackup.path), ['Guantes', 'Jeringas'])
  })

  it('rechaza un archivo de bytes aleatorios y la BD sigue abierta con los mismos datos', async () => {
    insertProduct(getDatabase(), 'Guantes')
    const fileName = 'backup_2020-01-01_120000.db'
    const garbage = randomBytes(64 * 1024)
    writeFileSync(join(backupsDir, fileName), garbage)

    await assert.rejects(() => restoreBackup(fileName), isValidationError)

    assert.deepEqual(productNames(getDatabase()), ['Guantes'])
    // No se crea backup de seguridad para un archivo inválido y el origen no se toca.
    assert.deepEqual(
      listBackups().map((entry) => entry.fileName),
      [fileName]
    )
    assert.deepEqual(readFileSync(join(backupsDir, fileName)), garbage)
    assertNoTempFilesInDbDir()
  })

  it('rechaza user_version = 99', async () => {
    insertProduct(getDatabase(), 'Guantes')
    const fileName = 'backup_2020-01-01_120000.db'
    buildDatabaseFile(join(backupsDir, fileName), { userVersion: 99 })

    await assert.rejects(() => restoreBackup(fileName), {
      name: 'ValidationError',
      message: /versión más nueva/
    })
    assert.deepEqual(productNames(getDatabase()), ['Guantes'])
    assertNoTempFilesInDbDir()
  })

  it('rechaza user_version = 4 (la siguiente a la actual)', async () => {
    insertProduct(getDatabase(), 'Guantes')
    const fileName = 'backup_2020-01-01_120000.db'
    buildDatabaseFile(join(backupsDir, fileName), { userVersion: 4 })

    await assert.rejects(() => restoreBackup(fileName), {
      name: 'ValidationError',
      message: /versión más nueva/
    })
    assert.deepEqual(productNames(getDatabase()), ['Guantes'])
    assertNoTempFilesInDbDir()
  })

  it('rechaza user_version = 0 (BD vacía o ajena)', async () => {
    const fileName = 'backup_2020-01-01_120000.db'
    writeFileSync(join(backupsDir, fileName), '')
    await assert.rejects(() => restoreBackup(fileName), isValidationError)
    assert.doesNotThrow(() => getDatabase())
  })

  it('rechaza una BD a la que le faltan tablas de su versión', async () => {
    const fileName = 'backup_2020-01-01_120000.db'
    buildDatabaseFile(join(backupsDir, fileName), {
      setup: (db) => db.exec('DROP TABLE sale_items')
    })
    await assert.rejects(() => restoreBackup(fileName), isValidationError)
    assert.doesNotThrow(() => getDatabase())
  })

  it('acepta un backup de una versión anterior del esquema (v1) y se migra al abrir', async () => {
    const sourcePath = join(outsideTmp.dir, 'antiguo.db')
    buildDatabaseFile(sourcePath, {
      list: migrations.filter((migration) => migration.version === 1),
      setup: (db) => insertProduct(db, 'Gasas')
    })

    const result = await restoreFromExternalFile(sourcePath)
    assert.equal(result.restored, true)
    assert.equal(existsSync(sourcePath), true)

    // La copia ya se migro durante la validacion: el archivo restaurado esta en la version actual.
    const restored = new Database(tmp.filePath, { readonly: true, fileMustExist: true })
    try {
      assert.equal(restored.pragma('user_version', { simple: true }), CURRENT_SCHEMA_VERSION)
      assert.equal(restored.pragma('journal_mode', { simple: true }), 'delete')
    } finally {
      restored.close()
    }

    initDatabase(tmp.filePath)
    assert.equal(getDatabase().pragma('user_version', { simple: true }), CURRENT_SCHEMA_VERSION)
    assert.deepEqual(productNames(getDatabase()), ['Gasas'])
    const columns = getDatabase()
      .prepare('PRAGMA table_info(products)')
      .all()
      .map((column) => column.name)
    assert.equal(columns.includes('sale_price'), true)
  })

  it('restaura un backup v2 y queda en v3, sin cambiar el archivo de origen', async () => {
    const fileName = 'backup_2020-01-01_120000.db'
    const sourcePath = join(backupsDir, fileName)
    const source = openNewV2Database(sourcePath)
    const rows = readV2Rows(source)
    source.close()
    const original = readFileSync(sourcePath)

    assert.equal((await restoreBackup(fileName)).restored, true)

    assert.deepEqual(readFileSync(sourcePath), original)
    const db = initDatabase(tmp.filePath)
    assert.equal(db.pragma('user_version', { simple: true }), 3)
    assert.deepEqual(readV2Rows(db), rows)
  })

  it('una copia premigracion_v2 se recupera con «Restaurar desde archivo…», no por nombre', async () => {
    const v2Path = join(outsideTmp.dir, 'consultorio-v2.db')
    createV2DatabaseFile(v2Path)
    const copy = await backupBeforeMigration(v2Path)
    const original = readFileSync(copy.path)

    await assert.rejects(() => restoreBackup(copy.fileName), isValidationError)
    assert.equal((await restoreFromExternalFile(copy.path)).restored, true)

    assert.deepEqual(readFileSync(copy.path), original)
    assert.equal(productNames(initDatabase(tmp.filePath)).length, 5)
  })

  // N1: archivos que pasan integrity_check y tienen los nombres de tabla esperados,
  // pero que harian fallar el arranque o la app. Se rechazan sin tocar la BD en uso.
  describe('validación de esquema y datos (N1)', () => {
    const v1Only = migrations.filter((migration) => migration.version === 1)
    const upToV2 = migrations.filter((migration) => migration.version <= 2)

    async function assertRejectedAndIntact(sourcePath, message) {
      insertProduct(getDatabase(), 'Guantes')
      const original = readFileSync(sourcePath)

      await assert.rejects(() => restoreFromExternalFile(sourcePath), {
        name: 'ValidationError',
        ...(message ? { message } : {})
      })

      assert.deepEqual(productNames(getDatabase()), ['Guantes'])
      assert.equal(getDatabasePath(), tmp.filePath)
      // Ni backup de seguridad ni cambios en el origen ni temporales.
      assert.deepEqual(listBackups(), [])
      assert.deepEqual(readFileSync(sourcePath), original)
      assertNoTempFilesInDbDir()
    }

    it('rechaza una v1 que ya tiene products.cost_price', async () => {
      const sourcePath = join(outsideTmp.dir, 'v1-con-cost-price.db')
      buildDatabaseFile(sourcePath, {
        list: v1Only,
        setup: (db) => db.exec('ALTER TABLE products ADD COLUMN cost_price INTEGER')
      })
      await assertRejectedAndIntact(sourcePath, /no es una base de datos válida/)
    })

    it('rechaza una v1 que ya tiene una tabla sales', async () => {
      const sourcePath = join(outsideTmp.dir, 'v1-con-sales.db')
      buildDatabaseFile(sourcePath, {
        list: v1Only,
        setup: (db) => db.exec('CREATE TABLE sales (id INTEGER PRIMARY KEY)')
      })
      await assertRejectedAndIntact(sourcePath, /no es una base de datos válida/)
    })

    it('rechaza una v2 sin la columna products.sale_price', async () => {
      const sourcePath = join(outsideTmp.dir, 'v2-sin-sale-price.db')
      buildDatabaseFile(sourcePath, {
        list: upToV2,
        setup: (db) => db.exec('ALTER TABLE products DROP COLUMN sale_price')
      })
      await assertRejectedAndIntact(sourcePath, /no es una base de datos válida/)
    })

    it('rechaza una v2 con una tabla de columnas distintas', async () => {
      const sourcePath = join(outsideTmp.dir, 'v2-sales-ajena.db')
      buildDatabaseFile(sourcePath, {
        list: upToV2,
        setup: (db) => db.exec('ALTER TABLE sales ADD COLUMN notas TEXT')
      })
      await assertRejectedAndIntact(sourcePath, /no es una base de datos válida/)
    })

    it('rechaza una v2 que ya tiene products.unit', async () => {
      const sourcePath = join(outsideTmp.dir, 'v2-con-unit.db')
      buildDatabaseFile(sourcePath, {
        list: upToV2,
        setup: (db) => db.exec('ALTER TABLE products ADD COLUMN unit TEXT')
      })
      await assertRejectedAndIntact(sourcePath, /no es una base de datos válida/)
    })

    it('rechaza una v3 sin la columna procedures.price', async () => {
      const sourcePath = join(outsideTmp.dir, 'v3-sin-price.db')
      buildDatabaseFile(sourcePath, {
        setup: (db) => db.exec('ALTER TABLE procedures RENAME COLUMN price TO precio')
      })
      await assertRejectedAndIntact(sourcePath, /no es una base de datos válida/)
    })

    it('rechaza una BD con filas huérfanas en sale_items', async () => {
      const sourcePath = join(outsideTmp.dir, 'v2-huerfanos.db')
      buildDatabaseFile(sourcePath, {
        list: upToV2,
        setup: (db) => {
          db.pragma('foreign_keys = OFF')
          db.prepare(
            `INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, unit_cost)
             VALUES (999, 999, 1, 100, 50)`
          ).run()
        }
      })
      await assertRejectedAndIntact(sourcePath, /referencias rotas/)
    })
  })

  for (const fileName of [
    '..\\x.db',
    'C:\\x.db',
    '../x.db',
    '/x.db',
    'sub/backup_2020-01-01_120000.db',
    '..',
    'backup_2020-01-01_120000.db\\..\\..\\x.db',
    'otra.db',
    '',
    null
  ]) {
    it(`rechaza el nombre ${JSON.stringify(fileName)}`, async () => {
      assert.throws(() => resolveBackupFilePath(fileName), isValidationError)
      await assert.rejects(() => restoreBackup(fileName), isValidationError)
      assert.doesNotThrow(() => getDatabase())
    })
  }

  it('rechaza un nombre válido que no existe en la carpeta de backups', async () => {
    await assert.rejects(() => restoreBackup('backup_2020-01-01_120000.db'), {
      name: 'ValidationError',
      message: /no existe/
    })
  })

  it('resuelve un nombre válido dentro de la carpeta de backups', async () => {
    const { fileName, path } = await createManualBackup()
    assert.equal(resolveBackupFilePath(fileName), path)
  })

  it('no permite restaurar desde la propia BD en uso', async () => {
    await assert.rejects(() => restoreFromExternalFile(tmp.filePath), isValidationError)
    assert.doesNotThrow(() => getDatabase())
  })

  it('rechaza una segunda restauración simultánea', async () => {
    const { fileName } = await createManualBackup()
    const first = restoreBackup(fileName)
    await assert.rejects(() => restoreBackup(fileName), {
      name: 'ValidationError',
      message: /en curso/
    })
    assert.equal((await first).restored, true)
  })

  it('si falla el backup de seguridad, la BD sigue abierta y sin cambios', async () => {
    insertProduct(getDatabase(), 'Guantes')
    const sourcePath = join(outsideTmp.dir, 'valida.db')
    buildDatabaseFile(sourcePath)
    // Una "carpeta" de backups que en realidad es un archivo: createManualBackup falla.
    const notADir = join(outsideTmp.dir, 'no-es-carpeta')
    writeFileSync(notADir, 'x')
    configureBackupsDir(notADir)

    await assert.rejects(() => restoreFromExternalFile(sourcePath))

    assert.deepEqual(productNames(getDatabase()), ['Guantes'])
    assertNoTempFilesInDbDir()
  })

  it(
    'si falla el reemplazo del archivo, reabre la BD original sin cambios',
    // En Windows otra conexión abierta bloquea el borrado/renombrado del archivo.
    { skip: process.platform !== 'win32' },
    async () => {
      insertProduct(getDatabase(), 'Guantes')
      const { fileName } = await createManualBackup()
      insertProduct(getDatabase(), 'Jeringas')

      const blocker = new Database(tmp.filePath)
      try {
        blocker.prepare('SELECT COUNT(*) FROM products').get()
        await assert.rejects(() => restoreBackup(fileName))
      } finally {
        blocker.close()
      }

      assert.deepEqual(productNames(getDatabase()), ['Guantes', 'Jeringas'])
      assertNoTempFilesInDbDir()
    }
  )

  it('si fallan el reemplazo y la reapertura, avisa con un ValidationError que pide reiniciar (N2)', async () => {
    insertProduct(getDatabase(), 'Guantes')
    const { fileName } = await createManualBackup()
    insertProduct(getDatabase(), 'Jeringas')

    // Simula un bloqueo del archivo (antivirus, visor de SQLite): el rename falla y,
    // desde ese momento, initDatabase tambien (su mkdirSync lanza EPERM).
    const realRenameSync = fs.renameSync
    const realMkdirSync = fs.mkdirSync
    const eperm = (syscall) =>
      Object.assign(new Error(`EPERM: operation not permitted, ${syscall}`), { code: 'EPERM' })
    fs.renameSync = () => {
      fs.mkdirSync = () => {
        throw eperm('mkdir')
      }
      syncBuiltinESMExports()
      throw eperm('rename')
    }
    syncBuiltinESMExports()

    let failure
    try {
      await assert.rejects(
        () => restoreBackup(fileName),
        (error) => {
          failure = error
          return true
        }
      )
    } finally {
      fs.renameSync = realRenameSync
      fs.mkdirSync = realMkdirSync
      syncBuiltinESMExports()
    }

    assert.equal(failure.name, 'ValidationError')
    assert.match(failure.message, /se reiniciará/)
    assert.match(failure.message, /no se modificaron/)
    assert.equal(failure.relaunchRequired, true)
    // La app queda sin BD (el handler IPC la reinicia), pero el archivo no cambio.
    assert.throws(() => getDatabase(), /no esta inicializada/)
    assert.deepEqual(readProductNames(tmp.filePath), ['Guantes', 'Jeringas'])
    assertNoTempFilesInDbDir()

    // Tras el "reinicio" la BD abre con sus datos.
    initDatabase(tmp.filePath)
    assert.deepEqual(productNames(getDatabase()), ['Guantes', 'Jeringas'])
  })

  it('un fallo de restauración que reabre bien la BD no pide reiniciar', async () => {
    const fileName = 'backup_2020-01-01_120000.db'
    writeFileSync(join(backupsDir, fileName), randomBytes(1024))
    await assert.rejects(
      () => restoreBackup(fileName),
      (error) => error.name === 'ValidationError' && error.relaunchRequired === undefined
    )
  })

  it('la restauración espera a que termine un backup en curso (N4)', async () => {
    insertProduct(getDatabase(), 'Guantes')
    const { fileName } = await createManualBackup()
    insertProduct(getDatabase(), 'Jeringas')

    const order = []
    const backup = createManualBackup().then((result) => {
      order.push('backup')
      return result
    })
    const restore = restoreBackup(fileName).then((result) => {
      order.push('restore')
      return result
    })
    const [backupResult, restoreResult] = await Promise.all([backup, restore])

    assert.deepEqual(order, ['backup', 'restore'])
    assert.notEqual(backupResult.fileName, restoreResult.safetyBackup.fileName)
    // El backup concurrente termino completo: no lo aborto el cierre de la BD.
    assert.deepEqual(readProductNames(backupResult.path), ['Guantes', 'Jeringas'])
    assert.deepEqual(readProductNames(restoreResult.safetyBackup.path), ['Guantes', 'Jeringas'])
  })

  it('una exportación lanzada durante una restauración espera a que termine (N4)', async () => {
    const { fileName } = await createManualBackup()
    const restore = restoreBackup(fileName)
    const exported = exportDatabaseCopy(join(outsideTmp.dir, 'copia.db'))

    assert.equal((await restore).restored, true)
    // Corre despues del cierre de la BD: falla limpio en vez de copiar a medias.
    await assert.rejects(() => exported, /no esta inicializada/)
    assert.equal(existsSync(join(outsideTmp.dir, 'copia.db')), false)
  })

  it('exporta una copia consistente al destino elegido', async () => {
    insertProduct(getDatabase(), 'Guantes')
    const destination = join(outsideTmp.dir, 'copia.db')
    writeFileSync(destination, 'archivo previo que el usuario aceptó sobrescribir')

    const result = await exportDatabaseCopy(destination)

    assert.deepEqual(result, { path: destination })
    assert.deepEqual(readProductNames(destination), ['Guantes'])
    assert.deepEqual(
      readdirSync(outsideTmp.dir).filter((name) => name.endsWith('.tmp')),
      []
    )
    assert.doesNotThrow(() => getDatabase())
  })

  it('no exporta sobre la BD en uso', async () => {
    await assert.rejects(() => exportDatabaseCopy(tmp.filePath), isValidationError)
    await assert.rejects(() => exportDatabaseCopy(`${tmp.filePath}-wal`), isValidationError)
    assert.doesNotThrow(() => getDatabase())
  })
})
