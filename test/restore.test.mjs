import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import {
  CURRENT_SCHEMA_VERSION,
  getDatabase,
  initDatabase,
  migrations,
  runMigrations
} from '../backend/database/database.js'
import {
  configureBackupsDir,
  createManualBackup,
  exportDatabaseCopy,
  listBackups,
  resolveBackupFilePath,
  restoreBackup,
  restoreFromExternalFile
} from '../backend/backup/backupService.js'
import { createTempDb, createTempDir } from './helpers/tempDb.mjs'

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

    initDatabase(tmp.filePath)
    assert.equal(getDatabase().pragma('user_version', { simple: true }), CURRENT_SCHEMA_VERSION)
    assert.deepEqual(productNames(getDatabase()), ['Gasas'])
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
