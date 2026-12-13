import { app, shell, BrowserWindow } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { registerIpcHandlers } from './ipc/index.js'
import { getDatabase } from '../backend/database/database.js'
import { runAutomaticBackupIfNeeded } from '../backend/backup/backupService.js'

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1000,
    height: 700,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev) {
    // Reenvía los console.log del Renderer a la terminal del Main Process,
    // util para verificar en Fase 1 que React renderiza y el IPC responde.
    mainWindow.webContents.on('console-message', (event) => {
      console.log(`[renderer] ${event.message}`)
    })
  }

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.consultorio.inventario')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerIpcHandlers()

  try {
    getDatabase()
    console.log('[main] Conexion SQLite (better-sqlite3) establecida correctamente')
  } catch (error) {
    console.error('[main] Error al conectar SQLite:', error)
  }

  // Sin await a proposito: no debe bloquear la apertura de la ventana.
  runAutomaticBackupIfNeeded()
    .then((result) => {
      if (result.created) {
        console.log('[backup] Backup automatico creado:', result.fileName)
      } else {
        console.log('[backup] Backup automatico omitido:', result.reason)
      }
    })
    .catch((error) => {
      console.error('[backup] Error al crear backup automatico:', error)
    })

  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
