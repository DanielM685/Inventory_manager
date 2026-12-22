import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { join } from 'path'
import * as backupService from '../../backend/backup/backupService.js'
import { handleResult } from './ipcResult.js'

// Contrato C5 de ROADMAP.md. El renderer nunca envia rutas: restore(fileName) recibe
// solo un nombre (lo valida backupService) y las rutas externas salen de los dialogos
// que se abren aqui, en Main.

// Tiempo para que la respuesta { success, data } llegue al renderer antes de reiniciar.
const RELAUNCH_DELAY_MS = 500

const DATABASE_FILE_FILTERS = [
  { name: 'Base de datos SQLite', extensions: ['db', 'sqlite', 'sqlite3'] },
  { name: 'Todos los archivos', extensions: ['*'] }
]

// Tras una restauracion correcta la BD queda cerrada (backupService): la app se
// reinicia para abrirla y migrarla desde cero, con la UI sin estado viejo.
function scheduleRelaunch() {
  setTimeout(() => {
    app.relaunch()
    app.exit(0)
  }, RELAUNCH_DELAY_MS)
}

// Como handleResult, pero pasa a `fn` la ventana que hizo la llamada, para que los
// dialogos sean modales sobre ella.
function handleWithWindow(fn) {
  return (event, ...args) =>
    handleResult(() => fn(BrowserWindow.fromWebContents(event.sender), ...args))(event)
}

function showOpenDialog(window, options) {
  return window ? dialog.showOpenDialog(window, options) : dialog.showOpenDialog(options)
}

function showSaveDialog(window, options) {
  return window ? dialog.showSaveDialog(window, options) : dialog.showSaveDialog(options)
}

function todayStamp() {
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

async function restoreFromFile(window) {
  const { canceled, filePaths } = await showOpenDialog(window, {
    title: 'Restaurar desde un archivo',
    properties: ['openFile'],
    filters: DATABASE_FILE_FILTERS
  })
  if (canceled || !filePaths?.length) {
    return { canceled: true }
  }

  const result = await backupService.restoreFromExternalFile(filePaths[0])
  scheduleRelaunch()
  return result
}

async function exportCopy(window) {
  const { canceled, filePath } = await showSaveDialog(window, {
    title: 'Exportar una copia de la base de datos',
    defaultPath: join(app.getPath('documents'), `consultorio_copia_${todayStamp()}.db`),
    filters: DATABASE_FILE_FILTERS
  })
  if (canceled || !filePath) {
    return { canceled: true }
  }

  return backupService.exportDatabaseCopy(filePath)
}

export function registerBackupHandlers() {
  ipcMain.handle(
    'backup:createManual',
    handleResult(() => backupService.createManualBackup())
  )

  ipcMain.handle(
    'backup:list',
    handleResult(() => backupService.listBackups())
  )

  ipcMain.handle(
    'backup:restore',
    handleResult(async (fileName) => {
      const result = await backupService.restoreBackup(fileName)
      scheduleRelaunch()
      return result
    })
  )

  ipcMain.handle('backup:restoreFromFile', handleWithWindow(restoreFromFile))

  ipcMain.handle('backup:exportCopy', handleWithWindow(exportCopy))
}
