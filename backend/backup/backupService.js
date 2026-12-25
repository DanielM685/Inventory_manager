import { basename, dirname, isAbsolute, join, resolve, win32, posix } from 'path'
import { randomBytes } from 'crypto'
import {
  closeSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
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
  initDatabase,
  runMigrations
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
// Copia previa a una migracion (contrato C9). A proposito NO casa con BACKUP_FILE_PATTERN:
// asi no se lista y ninguna rotacion la borra. Se recupera con "Restaurar desde archivo".
const PRE_MIGRATION_FILE_PREFIX = 'premigracion_v'
// Mientras se escribe y se verifica, esa copia lleva el nombre temporal de
// buildTempPath(dir, PRE_MIGRATION_TEMP_LABEL). El patron es exacto porque la limpieza
// borra lo que case con el: nunca un backup_..., un premigracion_... ni un archivo ajeno.
const PRE_MIGRATION_TEMP_LABEL = 'premigracion'
const PRE_MIGRATION_TEMP_PATTERN = /^\.premigracion-\d+-[0-9a-f]{12}\.tmp(-wal|-shm|-journal)?$/
const DAMAGED_DATABASE_MESSAGE = 'El archivo de la base de datos está dañado o no es válido.'
// `code` del error cuando la BD no se puede leer: electron/main.js muestra otro dialogo.
export const DAMAGED_DATABASE_CODE = 'DATABASE_DAMAGED'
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

// Nombre de una copia; a partir del segundo intento lleva el sufijo -2, -3...
function buildCopyFileName(prefix, date, attempt) {
  const suffix = attempt === 1 ? '' : `-${attempt}`
  return `${prefix}${formatTimestampForFileName(date)}${suffix}${BACKUP_FILE_EXTENSION}`
}

// Elige un nombre libre y lo RESERVA creando el archivo vacio con openSync(path, 'wx'),
// que falla si ya existe: asi dos backups del mismo segundo nunca eligen el mismo
// nombre aunque la copia (db.backup) termine despues de un await. Si el nombre ya
// existe se añade el sufijo -2, -3... para no sobrescribir nada.
function reserveUniqueBackupFile(backupsDir, date) {
  for (let attempt = 1; ; attempt += 1) {
    const fileName = buildCopyFileName(BACKUP_FILE_PREFIX, date, attempt)
    const filePath = join(backupsDir, fileName)
    let fd
    try {
      fd = openSync(filePath, 'wx')
    } catch (error) {
      if (error.code === 'EEXIST') continue
      throw error
    }
    closeSync(fd)
    return { fileName, filePath }
  }
}

// Cola unica (una promesa encadenada) para todas las operaciones que copian o
// reemplazan la BD: createManualBackup, el backup automatico, la copia previa a la
// migracion, exportDatabaseCopy y la restauracion. Cada una espera a que termine la
// anterior, de modo que una restauracion nunca cierra la BD con un db.backup en curso.
// Un fallo no corta la cola.
let operationQueue = Promise.resolve()

function enqueue(task) {
  const result = operationQueue.then(() => task())
  operationQueue = result.catch(() => {})
  return result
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
// `keepPath` (el archivo que se acaba de restaurar) no se borra aunque sobre: lo hara, si
// toca, la rotacion del siguiente backup.
function rotateBackups(backupsDir, keepPath = null) {
  const entries = readBackupEntries(backupsDir)
  for (const { fileName } of entries.slice(BACKUP_RETENTION_COUNT)) {
    const filePath = join(backupsDir, fileName)
    try {
      if (keepPath && isSameFile(filePath, keepPath)) continue
      unlinkSync(filePath)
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
//
// Estas dos versiones NO pasan por la cola: solo las llaman funciones que ya corren dentro
// de ella. La restauracion usa la primera, que no rota: no se puede borrar ninguna copia
// antes de haber reemplazado la BD.
async function createBackupWithoutRotation() {
  const backupsDir = resolveBackupsDir()
  const db = getDatabase()
  const { fileName, filePath } = reserveUniqueBackupFile(backupsDir, new Date())

  try {
    await db.backup(filePath)
  } catch (error) {
    // better-sqlite3 solo borra el destino si lo creo el; este lo reservamos nosotros.
    removeFileAndSidecars(filePath)
    throw error
  }

  return { fileName, path: filePath, createdAt: new Date().toISOString() }
}

async function createBackupInQueue() {
  const backup = await createBackupWithoutRotation()
  rotateBackups(resolveBackupsDir())
  return backup
}

export async function createManualBackup() {
  return enqueue(createBackupInQueue)
}

// Pensado para llamarse una vez al iniciar la app, sin await (ver electron/main.js),
// para no bloquear la apertura de la ventana mientras se copia la base.
export async function runAutomaticBackupIfNeeded() {
  return enqueue(async () => {
    const backupsDir = resolveBackupsDir()
    const mostRecent = findMostRecentBackup(backupsDir)

    if (mostRecent && Date.now() - mostRecent.mtimeMs < AUTOMATIC_BACKUP_INTERVAL_MS) {
      return { created: false, reason: 'Ya existe un backup de las ultimas 24 horas.' }
    }

    const result = await createBackupInQueue()
    return { created: true, ...result }
  })
}

// Copia previa a la migracion (contrato C9). electron/main.js la espera ANTES de
// initDatabase(): si lanza un error, no se migra. Abre la BD en solo lectura, asi que
// nunca modifica sus datos, y db.backup() incluye lo que siga pendiente en el -wal.
//
// Solo copia si la BD tiene una version anterior a la actual. Sin archivo, vacia
// (version 0), al dia o de una version futura (la rechaza initDatabase) no hace nada,
// y en esos casos tampoco necesita que la carpeta de backups sea utilizable.
//
// La copia solo recibe su nombre premigracion_v<N>_... cuando ya esta completa y
// verificada: si el proceso muere antes, queda un temporal que limpia el siguiente intento.
export async function backupBeforeMigration(databasePath) {
  return enqueue(async () => {
    // Con throwIfNoEntry solo se ignora "no existe"; un error de acceso si se lanza.
    if (!statSync(databasePath, { throwIfNoEntry: false })) {
      return { created: false }
    }

    let source
    try {
      source = new Database(databasePath, { readonly: true, fileMustExist: true })
      const fromVersion = source.pragma('user_version', { simple: true })
      if (fromVersion < 1 || fromVersion >= CURRENT_SCHEMA_VERSION) {
        return { created: false }
      }

      const backupsDir = resolveBackupsDir()
      const date = new Date()
      removeStalePreMigrationTemps(backupsDir)

      const tempPath = buildTempPath(backupsDir, PRE_MIGRATION_TEMP_LABEL)
      try {
        await source.backup(tempPath)
        verifyPreMigrationCopy(tempPath, fromVersion)
        // Leer una copia en modo WAL deja un -wal vacio y un -shm: el .db basta por si solo.
        removeSidecars(tempPath)
        const { fileName, filePath } = renameToPreMigrationName(
          tempPath,
          backupsDir,
          `${PRE_MIGRATION_FILE_PREFIX}${fromVersion}_`,
          date
        )
        return { created: true, fileName, path: filePath, fromVersion }
      } catch (error) {
        try {
          removeFileAndSidecars(tempPath)
        } catch {
          // lo limpiara el siguiente intento; importa el error original
        }
        throw error
      }
    } catch (error) {
      // Incluye los codigos extendidos, como SQLITE_CORRUPT_INDEX.
      if (/^SQLITE_(NOTADB|CORRUPT)/.test(error.code)) {
        throw damagedDatabaseError(error.message, error)
      }
      throw error
    } finally {
      source?.close()
    }
  })
}

// Borra los temporales que dejo un intento interrumpido. Corre dentro de la cola y la app
// tiene una sola instancia, asi que ninguno puede estar en uso. Un fallo no impide copiar.
function removeStalePreMigrationTemps(backupsDir) {
  let fileNames
  try {
    fileNames = readdirSync(backupsDir)
  } catch {
    return
  }
  for (const fileName of fileNames) {
    if (!PRE_MIGRATION_TEMP_PATTERN.test(fileName)) continue
    try {
      unlinkSync(join(backupsDir, fileName))
    } catch {
      // se reintentara en el siguiente intento
    }
  }
}

// Da a la copia verificada el primer nombre libre. renameSync pisaria un archivo existente,
// por eso se comprueba justo antes. No se reserva el nombre con un archivo vacio, como en
// reserveUniqueBackupFile: si el proceso muriera ahi, quedaria un premigracion_... inservible.
function renameToPreMigrationName(tempPath, backupsDir, prefix, date) {
  for (let attempt = 1; ; attempt += 1) {
    const fileName = buildCopyFileName(prefix, date, attempt)
    const filePath = join(backupsDir, fileName)
    if (lstatSync(filePath, { throwIfNoEntry: false })) continue
    renameSync(tempPath, filePath)
    return { fileName, filePath }
  }
}

function damagedDatabaseError(detail, cause) {
  const error = new Error(`${DAMAGED_DATABASE_MESSAGE} (${detail})`, { cause })
  error.code = DAMAGED_DATABASE_CODE
  return error
}

function verifyPreMigrationCopy(copyPath, expectedVersion) {
  const copy = new Database(copyPath, { readonly: true, fileMustExist: true })
  try {
    const integrity = copy.pragma('integrity_check')
    if (integrity.length !== 1 || integrity[0].integrity_check !== 'ok') {
      throw damagedDatabaseError(`integrity_check: ${integrity[0]?.integrity_check}`)
    }
    const version = copy.pragma('user_version', { simple: true })
    if (version !== expectedVersion) {
      throw new Error(
        `La copia previa quedó en la versión ${version} y se esperaba la ${expectedVersion}.`
      )
    }
  } finally {
    copy.close()
  }
}

// ---------------------------------------------------------------------------
// Restauracion y exportacion (contrato C5 de ROADMAP.md).
//
// Este modulo no abre dialogos ni reinicia la app (C1): electron/ipc/backupHandlers.js
// elige el archivo con `dialog` y, tras una restauracion correcta, llama a
// app.relaunch() + app.exit(0). Aqui solo se valida, se reemplaza el archivo y, si
// algo falla antes de reemplazarlo, se vuelve a abrir la BD original.
// ---------------------------------------------------------------------------

const SQLITE_SIDECAR_SUFFIXES = ['-wal', '-shm', '-journal']
const INVALID_DATABASE_MESSAGE =
  'El archivo seleccionado no es una base de datos válida de esta aplicación.'
const INCONSISTENT_DATA_MESSAGE =
  'El archivo seleccionado tiene datos inconsistentes (referencias rotas entre tablas).'
const REOPEN_FAILED_MESSAGE =
  'No se pudo reabrir la base de datos; la aplicación se reiniciará. Tus datos no se modificaron.'

let restoreInProgress = false

// En Windows las rutas no distinguen mayusculas: 'C:\\Data' y 'c:\\data' son el mismo archivo.
function samePath(a, b) {
  const left = resolve(a)
  const right = resolve(b)
  return process.platform === 'win32' ? left.toLowerCase() === right.toLowerCase() : left === right
}

// Como samePath, pero reconoce tambien el mismo archivo por otra ruta (enlace a la carpeta,
// nombre corto 8.3, unidad de red). Si no se puede comprobar lanza el error: quien borra
// debe tomarlo como "no borrar".
function isSameFile(a, b) {
  if (samePath(a, b)) return true
  const left = statSync(a, { bigint: true })
  const right = statSync(b, { bigint: true, throwIfNoEntry: false })
  return right !== undefined && left.dev === right.dev && left.ino === right.ino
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

// Descripcion comparable del esquema: por cada tabla (sin las internas sqlite_*), sus
// columnas (PRAGMA table_info) y sus claves foraneas (PRAGMA foreign_key_list).
function describeSchema(db) {
  const tables = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' ORDER BY name"
    )
    .all()
    .map((row) => row.name)

  const quote = (name) => `"${name.replaceAll('"', '""')}"`
  return tables.map((table) => ({
    table,
    columns: db
      .prepare(`PRAGMA table_info(${quote(table)})`)
      .all()
      .map(({ cid, name, type, notnull, dflt_value: dflt, pk }) => ({
        cid,
        name,
        type: type.toUpperCase(),
        notnull,
        dflt,
        pk
      })),
    foreignKeys: db
      .prepare(`PRAGMA foreign_key_list(${quote(table)})`)
      .all()
      .map(({ table: target, from, to, on_update: onUpdate, on_delete: onDelete }) => ({
        target,
        from,
        to,
        onUpdate,
        onDelete
      }))
      .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))
  }))
}

// Esquema de referencia: una BD en memoria migrada desde cero con las migraciones actuales.
function describeReferenceSchema() {
  const reference = new Database(':memory:')
  try {
    runMigrations(reference)
    return describeSchema(reference)
  } finally {
    reference.close()
  }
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
//
// Ademas de la integridad y la version, aplica sobre la copia las migraciones
// pendientes (las mismas que correrian al reiniciar) y exige que el resultado tenga
// exactamente las tablas, columnas y claves foraneas de una BD migrada desde cero, sin
// referencias rotas (PRAGMA foreign_key_check). Asi un archivo que haria fallar el
// arranque se rechaza ANTES de reemplazar la BD en uso.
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

    try {
      runMigrations(db)
    } catch {
      // p. ej. una v1 que ya tiene products.cost_price o una tabla sales.
      throw new ValidationError(INVALID_DATABASE_MESSAGE)
    }

    if (JSON.stringify(describeSchema(db)) !== JSON.stringify(describeReferenceSchema())) {
      throw new ValidationError(INVALID_DATABASE_MESSAGE)
    }

    if (db.pragma('foreign_key_check').length > 0) {
      throw new ValidationError(INCONSISTENT_DATA_MESSAGE)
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

// Reemplaza la BD en uso por `sourcePath`. Corre dentro de la cola de operaciones: si
// hay un backup o una exportacion en curso, espera a que termine. Una segunda
// restauracion mientras otra esta pendiente se rechaza. Orden (ROADMAP.md, bloque 10):
//   0. Copiar el origen a un temporal en la carpeta de la BD y validarlo.
//   1. Backup de seguridad de la BD actual, sin rotar.
//   2. wal_checkpoint(TRUNCATE) y closeDatabase().
//   3. Borrar los -wal/-shm de la BD cerrada y renombrar la copia sobre su ruta.
//   4. Rotar los backups, sin borrar nunca `sourcePath`. Un fallo aqui solo se registra.
// Si algo falla antes de completar el paso 3, no se borra ningun backup y la BD original
// se reabre con initDatabase() y queda tal como estaba. Si esa reapertura tambien falla se
// lanza un ValidationError con `relaunchRequired = true`: la app queda sin BD y el handler
// IPC debe reiniciarla. Si termina bien, la BD queda CERRADA: el llamador (el handler IPC)
// debe reiniciar la app, que la abre y migra al arrancar.
async function restoreFromPath(sourcePath) {
  if (restoreInProgress) {
    throw new ValidationError('Ya hay una restauración en curso.')
  }
  restoreInProgress = true
  try {
    return await enqueue(() => replaceDatabaseWith(sourcePath))
  } finally {
    restoreInProgress = false
  }
}

async function replaceDatabaseWith(sourcePath) {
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

    const safetyBackup = await createBackupWithoutRotation()

    getDatabase().pragma('wal_checkpoint(TRUNCATE)')
    closeDatabase()
    databaseClosed = true

    // Los -wal/-shm que queden se borran ANTES del rename, mientras un fallo todavia se
    // puede revertir: un -wal viejo aplicado sobre el archivo restaurado lo corromperia.
    // Tras el checkpoint TRUNCATE y el cierre no contienen datos pendientes, y con la BD
    // cerrada nada en este proceso los vuelve a crear despues del rename.
    removeSidecars(databasePath)
    renameSync(tempPath, databasePath)

    rotateBackupsAfterRestore(sourcePath)
    return { restored: true, safetyBackup }
  } catch (error) {
    removeFileAndSidecars(tempPath)
    if (databaseClosed) {
      // El rename es atomico: si fallo, el archivo original sigue intacto en su ruta.
      try {
        initDatabase(databasePath)
      } catch (reopenError) {
        console.error('[backup] Fallo la restauracion:', error)
        console.error('[backup] No se pudo reabrir la base de datos original:', reopenError)
        const reopenFailure = new ValidationError(REOPEN_FAILED_MESSAGE)
        reopenFailure.relaunchRequired = true
        throw reopenFailure
      }
    }
    throw error
  }
}

// La BD ya se reemplazo: un fallo al rotar no puede convertir la restauracion en un error.
function rotateBackupsAfterRestore(sourcePath) {
  try {
    rotateBackups(resolveBackupsDir(), sourcePath)
  } catch (error) {
    console.error('[backup] No se pudieron rotar los backups tras restaurar:', error)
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

  return enqueue(async () => {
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
  })
}
