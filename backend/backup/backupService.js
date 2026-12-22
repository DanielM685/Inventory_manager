import { join } from 'path'
import { existsSync, mkdirSync, readdirSync, statSync } from 'fs'
import { getDatabase } from '../database/database.js'

// Backups de consultorio.db. Vive fuera de backend/modules/inventory a proposito:
// no es logica de negocio de un dominio, es infraestructura de proteccion de
// datos que aplica a toda la base (mismo criterio que backend/database/, ver
// seccion 5.2 de PROYECT_SPEC.md). No lo usa inventoryService ni lo usan los
// repositories.

const BACKUP_FILE_PREFIX = 'backup_'
const BACKUP_FILE_EXTENSION = '.db'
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
  return `${year}-${month}-${day}_${hours}${minutes}`
}

function findMostRecentBackup(backupsDir) {
  if (!existsSync(backupsDir)) {
    return null
  }

  const backupFiles = readdirSync(backupsDir).filter(
    (name) => name.startsWith(BACKUP_FILE_PREFIX) && name.endsWith(BACKUP_FILE_EXTENSION)
  )

  let mostRecent = null
  for (const fileName of backupFiles) {
    const mtimeMs = statSync(join(backupsDir, fileName)).mtimeMs
    if (!mostRecent || mtimeMs > mostRecent.mtimeMs) {
      mostRecent = { fileName, mtimeMs }
    }
  }
  return mostRecent
}

// Usa el Online Backup API de SQLite (expuesto por better-sqlite3 como
// db.backup()), que copia una base de datos abierta de forma segura y
// consistente -a diferencia de copiar el archivo .db con fs.copyFile, que
// puede perder cambios todavia no volcados desde consultorio.db-wal si la
// conexion sigue abierta (ver seccion 9 "Atomicidad" de PROYECT_SPEC.md, mismo
// espiritu de no dejar la base en un estado inconsistente).
export async function createManualBackup() {
  const backupsDir = resolveBackupsDir()
  const fileName = `${BACKUP_FILE_PREFIX}${formatTimestampForFileName(new Date())}${BACKUP_FILE_EXTENSION}`
  const destinationPath = join(backupsDir, fileName)

  const db = getDatabase()
  await db.backup(destinationPath)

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
