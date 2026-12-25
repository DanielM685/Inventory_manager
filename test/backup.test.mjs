import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { closeDatabase } from '../backend/database/database.js'
import {
  BACKUP_RETENTION_COUNT,
  backupBeforeMigration,
  configureBackupsDir,
  createManualBackup,
  listBackups,
  runAutomaticBackupIfNeeded
} from '../backend/backup/backupService.js'
import { createTempDb, createTempDir } from './helpers/tempDb.mjs'
import { createV2DatabaseFile } from './helpers/v2Db.mjs'

const DAY_MS = 24 * 60 * 60 * 1000

describe('backups (C4)', () => {
  let tmp
  let backupsTmp
  let backupsDir

  beforeEach(() => {
    tmp = createTempDb()
    backupsTmp = createTempDir('inventario-backups-')
    backupsDir = backupsTmp.dir
    configureBackupsDir(backupsDir)
  })

  afterEach(() => {
    tmp.cleanup()
    backupsTmp.cleanup()
  })

  function touch(fileName, ageMs) {
    const filePath = join(backupsDir, fileName)
    writeFileSync(filePath, 'x')
    const when = new Date(Date.now() - ageMs)
    utimesSync(filePath, when, when)
  }

  it('dos backups en el mismo minuto generan dos archivos', async () => {
    const first = await createManualBackup()
    const second = await createManualBackup()
    assert.notEqual(first.fileName, second.fileName)
    assert.match(first.fileName, /^backup_\d{4}-\d{2}-\d{2}_\d{6}(-\d+)?\.db$/)
    assert.equal(existsSync(first.path), true)
    assert.equal(existsSync(second.path), true)
    assert.equal(listBackups().length, 2)
  })

  it('añade sufijo -2, -3 si el nombre ya existe', async () => {
    const RealDate = Date
    const fixed = new RealDate(2026, 0, 2, 3, 4, 5)
    globalThis.Date = class extends RealDate {
      constructor(...args) {
        if (args.length === 0) super(fixed.getTime())
        else super(...args)
      }
    }
    try {
      const a = await createManualBackup()
      const b = await createManualBackup()
      const c = await createManualBackup()
      assert.equal(a.fileName, 'backup_2026-01-02_030405.db')
      assert.equal(b.fileName, 'backup_2026-01-02_030405-2.db')
      assert.equal(c.fileName, 'backup_2026-01-02_030405-3.db')
    } finally {
      globalThis.Date = RealDate
    }
  })

  it('dos backups lanzados a la vez en el mismo segundo crean archivos distintos (N4)', async () => {
    const RealDate = Date
    const fixed = new RealDate(2026, 0, 2, 3, 4, 5)
    globalThis.Date = class extends RealDate {
      constructor(...args) {
        if (args.length === 0) super(fixed.getTime())
        else super(...args)
      }
    }
    let results
    try {
      results = await Promise.all([createManualBackup(), createManualBackup()])
    } finally {
      globalThis.Date = RealDate
    }

    assert.deepEqual(
      results.map((result) => result.fileName),
      ['backup_2026-01-02_030405.db', 'backup_2026-01-02_030405-2.db']
    )
    for (const { path } of results) {
      const copy = new Database(path, { readonly: true, fileMustExist: true })
      try {
        assert.equal(copy.pragma('integrity_check', { simple: true }), 'ok')
      } finally {
        copy.close()
      }
    }
    assert.equal(listBackups().length, 2)
  })

  it('el nombre se reserva antes de copiar: nunca sobrescribe un archivo existente', async () => {
    const RealDate = Date
    const fixed = new RealDate(2026, 0, 2, 3, 4, 5)
    globalThis.Date = class extends RealDate {
      constructor(...args) {
        if (args.length === 0) super(fixed.getTime())
        else super(...args)
      }
    }
    writeFileSync(join(backupsDir, 'backup_2026-01-02_030405.db'), 'previo')
    try {
      const result = await createManualBackup()
      assert.equal(result.fileName, 'backup_2026-01-02_030405-2.db')
    } finally {
      globalThis.Date = RealDate
    }
    assert.equal(readFileSync(join(backupsDir, 'backup_2026-01-02_030405.db'), 'utf8'), 'previo')
  })

  it('si la copia falla, no deja el archivo reservado', async () => {
    closeDatabase()
    await assert.rejects(() => createManualBackup(), /no esta inicializada/)
    assert.deepEqual(readdirSync(backupsDir), [])
  })

  it('con 32 backups quedan los 30 más recientes', async () => {
    assert.equal(BACKUP_RETENTION_COUNT, 30)
    for (let i = 0; i < 32; i += 1) {
      const day = String(i + 1).padStart(2, '0')
      // i = 0 es el más antiguo (hace 100 días); i = 31 el más reciente (hace 69 días)
      touch(`backup_2020-01-${day}_1200.db`, (100 - i) * DAY_MS)
    }

    await createManualBackup()

    const remaining = listBackups()
    assert.equal(remaining.length, BACKUP_RETENTION_COUNT)
    const names = remaining.map((entry) => entry.fileName)
    assert.equal(names.includes('backup_2020-01-01_1200.db'), false)
    assert.equal(names.includes('backup_2020-01-02_1200.db'), false)
    assert.equal(names.includes('backup_2020-01-03_1200.db'), false)
    assert.equal(names.includes('backup_2020-01-04_1200.db'), true)
    assert.equal(names.includes('backup_2020-01-31_1200.db'), true)
  })

  it('la rotación no toca archivos que no casan con el patrón', async () => {
    writeFileSync(join(backupsDir, 'notas.txt'), 'notas')
    writeFileSync(join(backupsDir, 'otra.db'), 'otra')
    writeFileSync(join(backupsDir, 'backup_manual.db'), 'manual')
    writeFileSync(join(backupsDir, 'backup_2020-01-01_1200.db.bak'), 'bak')
    for (let i = 0; i < 32; i += 1) {
      touch(`backup_2020-02-${String(i + 1).padStart(2, '0')}_1200.db`, (100 - i) * DAY_MS)
    }

    await createManualBackup()

    const files = readdirSync(backupsDir)
    for (const kept of [
      'notas.txt',
      'otra.db',
      'backup_manual.db',
      'backup_2020-01-01_1200.db.bak'
    ]) {
      assert.equal(files.includes(kept), true, `${kept} debe seguir ahí`)
    }
    assert.equal(listBackups().length, BACKUP_RETENTION_COUNT)
    const names = listBackups().map((entry) => entry.fileName)
    assert.equal(names.includes('notas.txt'), false)
    assert.equal(names.includes('otra.db'), false)
  })

  it('la copia previa a la migración no se lista ni se rota, aunque sea la más antigua (C9)', async () => {
    const v2Path = join(tmp.dir, 'v2.db')
    createV2DatabaseFile(v2Path)
    const copy = await backupBeforeMigration(v2Path)
    const longAgo = new Date(Date.now() - 1000 * DAY_MS)
    utimesSync(copy.path, longAgo, longAgo)
    const content = readFileSync(copy.path)
    for (let i = 0; i < 32; i += 1) {
      touch(`backup_2020-03-${String(i + 1).padStart(2, '0')}_1200.db`, (100 - i) * DAY_MS)
    }

    await createManualBackup()

    const names = listBackups().map((entry) => entry.fileName)
    assert.equal(names.length, BACKUP_RETENTION_COUNT)
    assert.equal(names.includes(copy.fileName), false)
    assert.deepEqual(readFileSync(copy.path), content)
  })

  it('la copia previa a la migración no cuenta como backup automático reciente (C9)', async () => {
    const v2Path = join(tmp.dir, 'v2.db')
    createV2DatabaseFile(v2Path)
    await backupBeforeMigration(v2Path)
    assert.equal((await runAutomaticBackupIfNeeded()).created, true)
  })

  it('reconoce los nombres antiguos sin segundos y los ordena del más reciente al más antiguo', () => {
    touch('backup_2020-01-01_1200.db', 3 * DAY_MS)
    touch('backup_2020-01-02_1200.db', 2 * DAY_MS)
    touch('backup_2020-01-03_120000.db', 1 * DAY_MS)
    touch('backup_2020-01-03_120000-2.db', 0)
    writeFileSync(join(backupsDir, 'notas.txt'), 'x')

    const list = listBackups()
    assert.deepEqual(
      list.map((entry) => entry.fileName),
      [
        'backup_2020-01-03_120000-2.db',
        'backup_2020-01-03_120000.db',
        'backup_2020-01-02_1200.db',
        'backup_2020-01-01_1200.db'
      ]
    )
    assert.equal(list[0].sizeBytes, 1)
    assert.equal(Number.isNaN(Date.parse(list[0].createdAt)), false)
  })

  it('el backup automático se omite si hay uno de menos de 24 h', async () => {
    touch('backup_2020-01-01_1200.db', 60 * 60 * 1000)
    const result = await runAutomaticBackupIfNeeded()
    assert.equal(result.created, false)
    assert.equal(listBackups().length, 1)
  })

  it('el backup automático se crea si el último tiene más de 24 h', async () => {
    touch('backup_2020-01-01_1200.db', 2 * DAY_MS)
    const result = await runAutomaticBackupIfNeeded()
    assert.equal(result.created, true)
    assert.equal(listBackups().length, 2)
  })

  it('un archivo ajeno reciente no cuenta para el backup automático', async () => {
    writeFileSync(join(backupsDir, 'otra.db'), 'x')
    const result = await runAutomaticBackupIfNeeded()
    assert.equal(result.created, true)
  })
})
