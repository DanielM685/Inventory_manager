import { basename, dirname, isAbsolute, join, resolve, win32, posix } from 'path'
import { randomBytes } from 'crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync
} from 'fs'
import Database from 'better-sqlite3'
import {
  CURRENT_SCHEMA_VERSION,
  closeDatabase,
  getDatabase,
  getDatabasePath,
  initDatabase
} from '../database/database.js'
import { ValidationError } from '../shared/validation.js'

// Backups de consultorio.db. Vive fuera de backend/modules/inventory a proposito:
// no es logica de negocio de un dominio, es infraestructura de proteccion de
// datos que aplica a toda la base (mismo criterio que backend/database/, ver
// seccion 5.2 de PROYECT_SPEC.md). No lo usa inventoryService ni lo usan los
// repositories.

const BACKUP_FILE_PREFIX = 'backup_'
const BACKUP_FILE_EXTENSION = '.db'
// Contrato C4. Es la UNICA fuente de verdad de que archivos de la carpeta son backups:
// la lectura, el listado y la rotacion (que borra) solo tocan nombres que casen exacto.
const BACKUP_FILE_PATTERN = /^backup_\d{4}-\d{2}-\d{2}_\d{4}(\d{2})?(-\d+)?\.db$/
export const BACKUP_RETENTION_COUNT = 30
const AUTOMATIC_BACKUP_INTERVAL_MS = 24 * 60 * 60 * 1000 // "maximo uno por dia"

// La carpeta la decide electron/main.js (contrato C1 de ROADMAP.md): userData/backups
// en produccion y process.cwd()/backups en desarrollo. Este modulo no conoce Electron.
let configuredBackupsDir = null

export function configureBackupsDir(dir) {
  if (typeof dir !== 'string' || dir.trim() === '') {
    throw new Error('configureBackupsDir(dir) requiere la ruta de la carpeta de backups.')
  }
  configuredBackupsDir = dir
}

function resolveBackupsDir() {
  if (!configuredBackupsDir) {
    throw new Error(
      'La carpeta de backups no esta configurada. Llama a configureBackupsDir(dir) antes.'
    )
  }
  mkdirSync(configuredBackupsDir, { recursive: true })
  return configuredBackupsDir
}

function formatTimestampForFileName(date) {
  const pad = (value) => String(value).padStart(2, '0')
  const year = date.getFullYear()
  const month = pad(date.getMonth() + 1)
  const day = pad(date.getDate())
  const hours = pad(date.getHours())
  const minutes = pad(date.getMinutes())
  const seconds = pad(date.getSeconds())
  return `${year}-${month}-${day}_${hours}${minutes}${seconds}`
}

// Si el nombre ya existe se añade el sufijo -2, -3... para no sobrescribir nada.
function buildUniqueFileName(backupsDir, date) {
  const base = `${BACKUP_FILE_PREFIX}${formatTimestampForFileName(date)}`
  let fileName = `${base}${BACKUP_FILE_EXTENSION}`
  for (let counter = 2; existsSync(join(backupsDir, fileName)); counter += 1) {
    fileName = `${base}-${counter}${BACKUP_FILE_EXTENSION}`
  }
  return fileName
}

// Desempate cuando dos backups tienen el mismo mtime: marca de tiempo del nombre y luego
// el numero de sufijo (sin sufijo = 1).
function nameOrderKey(fileName) {
  const match = /^backup_(\d{4}-\d{2}-\d{2}_\d+)(?:-(\d+))?\.db$/.exec(fileName)
  return { stamp: match[1], suffix: match[2] ? Number(match[2]) : 1 }
}

// Lee la carpeta y devuelve solo los backups reconocidos (C4), del mas reciente al mas antiguo.
function readBackupEntries(backupsDir) {
  if (!existsSync(backupsDir)) {
    return []
  }

  const entries = []
  for (const fileName of readdirSync(backupsDir)) {
    if (!BACKUP_FILE_PATTERN.test(fileName)) {
      continue
    }
    let stats
    try {
      stats = statSync(join(backupsDir, fileName))
    } catch {
      continue
    }
    if (stats.isFile()) {
      entries.push({ fileName, sizeBytes: stats.size, mtimeMs: stats.mtimeMs })
    }
  }

  return entries.sort((a, b) => {
    if (b.mtimeMs !== a.mtimeMs) return b.mtimeMs - a.mtimeMs
    const keyA = nameOrderKey(a.fileName)
    const keyB = nameOrderKey(b.fileName)
    if (keyA.stamp !== keyB.stamp) return keyA.stamp < keyB.stamp ? 1 : -1
    return keyB.suffix - keyA.suffix
  })
}

export function listBackups() {
  const backupsDir = resolveBackupsDir()
  return readBackupEntries(backupsDir).map(({ fileName, sizeBytes, mtimeMs }) => ({
    fileName,
    sizeBytes,
    createdAt: new Date(mtimeMs).toISOString()
  }))
}

// Conserva los BACKUP_RETENTION_COUNT mas recientes. Solo recibe entradas ya filtradas
// por BACKUP_FILE_PATTERN; un fallo al borrar uno no debe invalidar el backup recien hecho.
function rotateBackups(backupsDir) {
  const entries = readBackupEntries(backupsDir)
  for (const { fileName } of entries.slice(BACKUP_RETENTION_COUNT)) {
    try {
      unlinkSync(join(backupsDir, fileName))
    } catch {
      // se reintentara en la siguiente rotacion
    }
  }
}

function findMostRecentBackup(backupsDir) {
  const [mostRecent] = readBackupEntries(backupsDir)
  return mostRecent ?? null
}

// Usa el Online Backup API de SQLite (expuesto por better-sqlite3 como
// db.backup()), que copia una base de datos abierta de forma segura y
// consistente -a diferencia de copiar el archivo .db con fs.copyFile, que
// puede perder cambios todavia no volcados desde consultorio.db-wal si la
// conexion sigue abierta (ver seccion 9 "Atomicidad" de PROYECT_SPEC.md, mismo
// espiritu de no dejar la base en un estado inconsistente).
export async function createManualBackup() {
  const backupsDir = resolveBackupsDir()
  const fileName = buildUniqueFileName(backupsDir, new Date())
  const destinationPath = join(backupsDir, fileName)

  const db = getDatabase()
  await db.backup(destinationPath)
  rotateBackups(backupsDir)

  return { fileName, path: destinationPath, createdAt: new Date().toISOString() }
}

// Pensado para llamarse una vez al iniciar la app, sin await (ver electron/main.js),
// para no bloquear la apertura de la ventana mientras se copia la base.
export async function runAutomaticBackupIfNeeded() {
  const backupsDir = resolveBackupsDir()
  const mostRecent = findMostRecentBackup(backupsDir)

  if (mostRecent && Date.now() - mostRecent.mtimeMs < AUTOMATIC_BACKUP_INTERVAL_MS) {
    return { created: false, reason: 'Ya existe un backup de las ultimas 24 horas.' }
  }

  const result = await createManualBackup()
  return { created: true, ...result }
}

// ---------------------------------------------------------------------------
// Restauracion y exportacion (contrato C5 de ROADMAP.md).
//
// Este modulo no abre dialogos ni reinicia la app (C1): electron/ipc/backupHandlers.js
// elige el archivo con `dialog` y, tras una restauracion correcta, llama a
// app.relaunch() + app.exit(0). Aqui solo se valida, se reemplaza el archivo y, si
// algo falla antes de reemplazarlo, se vuelve a abrir la BD original.
// ---------------------------------------------------------------------------

// Tablas que debe tener una BD segun su user_version (ver migraciones en
// backend/database/database.js): cada version exige las suyas y las de las anteriores.
const REQUIRED_TABLES_BY_VERSION = Object.freeze({
  1: ['products', 'movements'],
  2: ['sales', 'sale_items']
})

const SQLITE_SIDECAR_SUFFIXES = ['-wal', '-shm', '-journal']
const INVALID_DATABASE_MESSAGE =
  'El archivo seleccionado no es una base de datos válida de esta aplicación.'

let restoreInProgress = false

// En Windows las rutas no distinguen mayusculas: 'C:\\Data' y 'c:\\data' son el mismo archivo.
function samePath(a, b) {
  const left = resolve(a)
  const right = resolve(b)
  return process.platform === 'win32' ? left.toLowerCase() === right.toLowerCase() : left === right
}

function isDatabaseFileOrSidecar(candidatePath, databasePath) {
  return [databasePath, ...SQLITE_SIDECAR_SUFFIXES.map((suffix) => databasePath + suffix)].some(
    (path) => samePath(candidatePath, path)
  )
}

// Nombre temporal unico junto a `targetDir`, para que el renameSync final sea en el
// mismo volumen (atomico) y nunca pise un archivo existente.
function buildTempPath(targetDir, label) {
  return join(targetDir, `.${label}-${process.pid}-${randomBytes(6).toString('hex')}.tmp`)
}

function removeFileAndSidecars(filePath) {
  for (const path of [filePath, ...SQLITE_SIDECAR_SUFFIXES.map((suffix) => filePath + suffix)]) {
    rmSync(path, { force: true })
  }
}

function removeSidecars(filePath) {
  for (const suffix of SQLITE_SIDECAR_SUFFIXES) {
    rmSync(filePath + suffix, { force: true })
  }
}

// C5: el renderer solo envia un nombre de archivo, nunca una ruta. Se rechazan los
// separadores (de Windows y POSIX), '..' y las rutas absolutas, y el nombre debe casar
// con el patron de C4. El resultado se resuelve siempre dentro de la carpeta de backups.
export function resolveBackupFilePath(fileName) {
  if (typeof fileName !== 'string' || fileName.trim() === '') {
    throw new ValidationError('Indica el nombre del backup a restaurar.')
  }
  if (
    fileName.includes('/') ||
    fileName.includes('\\') ||
    fileName.includes('..') ||
    win32.isAbsolute(fileName) ||
    posix.isAbsolute(fileName) ||
    !BACKUP_FILE_PATTERN.test(fileName)
  ) {
    throw new ValidationError('El nombre del backup no es válido.')
  }

  const backupsDir = resolveBackupsDir()
  const filePath = join(backupsDir, fileName)
  if (!samePath(dirname(filePath), backupsDir) || basename(filePath) !== fileName) {
    throw new ValidationError('El nombre del backup no es válido.')
  }

  let stats
  try {
    stats = statSync(filePath)
  } catch {
    throw new ValidationError('El backup seleccionado no existe.')
  }
  if (!stats.isFile()) {
    throw new ValidationError('El backup seleccionado no existe.')
  }
  return filePath
}

// Valida una COPIA (nunca el archivo de origen ni la BD en uso). Abre la copia en
// lectura/escritura a proposito: es desechable, y asi SQLite puede crear sus -wal/-shm
// si la copia viene en modo WAL. Al final la deja en journal_mode = DELETE para que sea
// un archivo autocontenido, sin depender de ningun -wal, cuando se renombre sobre la BD.
function validateDatabaseCopy(copyPath) {
  let db
  try {
    db = new Database(copyPath, { fileMustExist: true })

    let integrity
    try {
      integrity = db.pragma('integrity_check')
    } catch {
      throw new ValidationError(INVALID_DATABASE_MESSAGE)
    }
    if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') {
      throw new ValidationError('El archivo seleccionado está dañado (falló la verificación).')
    }

    const version = db.pragma('user_version', { simple: true })
    if (!Number.isSafeInteger(version) || version < 1) {
      throw new ValidationError(INVALID_DATABASE_MESSAGE)
    }
    if (version > CURRENT_SCHEMA_VERSION) {
      throw new ValidationError(
        'El archivo fue creado por una versión más nueva de la aplicación. ' +
          'Actualiza la aplicación para restaurarlo.'
      )
    }

    const existingTables = new Set(
      db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all()
        .map((row) => row.name)
    )
    for (let v = 1; v <= version; v += 1) {
      for (const table of REQUIRED_TABLES_BY_VERSION[v] ?? []) {
        if (!existingTables.has(table)) {
          throw new ValidationError(INVALID_DATABASE_MESSAGE)
        }
      }
    }

    db.pragma('journal_mode = DELETE')
  } catch (error) {
    if (error instanceof ValidationError) throw error
    // Cualquier otro fallo al leer la copia (cabecera invalida, archivo cifrado...)
    // significa que no es una BD utilizable.
    throw new ValidationError(INVALID_DATABASE_MESSAGE)
  } finally {
    db?.close()
  }
}

// Reemplaza la BD en uso por `sourcePath`. Orden (ROADMAP.md, bloque 10):
//   0. Copiar el origen a un temporal en la carpeta de la BD y validarlo.
//   1. Backup de seguridad de la BD actual con createManualBackup().
//   2. wal_checkpoint(TRUNCATE) y closeDatabase().
//   3. Borrar los -wal/-shm de la BD cerrada y renombrar la copia sobre su ruta.
// Si algo falla antes de completar el paso 3, la BD original se reabre con
// initDatabase() y queda tal como estaba. Si termina bien, la BD queda CERRADA: el
// llamador (el handler IPC) debe reiniciar la app, que la abre y migra al arrancar.
async function restoreFromPath(sourcePath) {
  if (restoreInProgress) {
    throw new ValidationError('Ya hay una restauración en curso.')
  }
  restoreInProgress = true

  const databasePath = getDatabasePath()
  const tempPath = buildTempPath(dirname(databasePath), 'restore')
  let databaseClosed = false

  try {
    if (isDatabaseFileOrSidecar(sourcePath, databasePath)) {
      throw new ValidationError('No se puede restaurar la base de datos que está en uso.')
    }

    try {
      copyFileSync(sourcePath, tempPath)
    } catch {
      throw new ValidationError('No se pudo leer el archivo seleccionado.')
    }
    validateDatabaseCopy(tempPath)
    removeSidecars(tempPath)

    const safetyBackup = await createManualBackup()

    getDatabase().pragma('wal_checkpoint(TRUNCATE)')
    closeDatabase()
    databaseClosed = true

    // Los -wal/-shm que queden se borran ANTES del rename, mientras un fallo todavia se
    // puede revertir: un -wal viejo aplicado sobre el archivo restaurado lo corromperia.
    // Tras el checkpoint TRUNCATE y el cierre no contienen datos pendientes, y con la BD
    // cerrada nada en este proceso los vuelve a crear despues del rename.
    removeSidecars(databasePath)
    renameSync(tempPath, databasePath)

    return { restored: true, safetyBackup }
  } catch (error) {
    removeFileAndSidecars(tempPath)
    if (databaseClosed) {
      // El rename es atomico: si fallo, el archivo original sigue intacto en su ruta.
      try {
        initDatabase(databasePath)
      } catch (reopenError) {
        console.error('[backup] No se pudo reabrir la base de datos original:', reopenError)
      }
    }
    throw error
  } finally {
    restoreInProgress = false
  }
}

// Restaura un backup de la carpeta de backups por su nombre (C5: nunca una ruta).
export async function restoreBackup(fileName) {
  return restoreFromPath(resolveBackupFilePath(fileName))
}

// Restaura desde un archivo elegido en el dialogo de Main (no desde el renderer).
export async function restoreFromExternalFile(filePath) {
  if (typeof filePath !== 'string' || !isAbsolute(filePath)) {
    throw new Error('restoreFromExternalFile(filePath) requiere una ruta absoluta.')
  }
  return restoreFromPath(filePath)
}

// Exporta una copia consistente de la BD (Online Backup API) a `destinationPath`,
// elegido en el dialogo de guardado de Main. Se escribe primero a un temporal en la
// misma carpeta y luego se renombra: asi se puede sobrescribir cualquier archivo que
// el usuario confirmo en el dialogo y nunca queda una copia a medias con ese nombre.
export async function exportDatabaseCopy(destinationPath) {
  if (typeof destinationPath !== 'string' || !isAbsolute(destinationPath)) {
    throw new Error('exportDatabaseCopy(destinationPath) requiere una ruta absoluta.')
  }
  if (isDatabaseFileOrSidecar(destinationPath, getDatabasePath())) {
    throw new ValidationError('Elige otro archivo: ese es la base de datos en uso.')
  }

  const db = getDatabase()
  const tempPath = buildTempPath(dirname(destinationPath), 'export')
  try {
    await db.backup(tempPath)
    renameSync(tempPath, destinationPath)
  } catch (error) {
    removeFileAndSidecars(tempPath)
    throw error
  }
  return { path: destinationPath }
}
