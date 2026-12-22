import { join } from 'path'
import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'fs'
import { getDatabase } from '../database/database.js'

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
