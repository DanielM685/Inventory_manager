import { app, shell, BrowserWindow, dialog } from 'electron'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { registerIpcHandlers } from './ipc/index.js'
import { initDatabase } from '../backend/database/database.js'
import {
  DAMAGED_DATABASE_CODE,
  backupBeforeMigration,
  configureBackupsDir,
  runAutomaticBackupIfNeeded
} from '../backend/backup/backupService.js'
// `?asset` (electron-vite) resuelve la ruta correcta en desarrollo y empaquetado
// (resources/** va en asarUnpack).
import icon from '../resources/icon.png?asset'

// Rutas de datos (contrato C1 de ROADMAP.md). Deben ser EXACTAMENTE estas: cambiarlas
// dejaria huerfanos los datos de las instalaciones existentes.
//   Empaquetado: userData/database/consultorio.db y userData/backups
//   Desarrollo:  cwd/data/consultorio.db y cwd/backups
function resolveDataPaths() {
  if (app.isPackaged) {
    const userData = app.getPath('userData')
    return {
      databasePath: join(userData, 'database', 'consultorio.db'),
      backupsDir: join(userData, 'backups')
    }
  }
  return {
    databasePath: join(process.cwd(), 'data', 'consultorio.db'),
    backupsDir: join(process.cwd(), 'backups')
  }
}

// Solo se abren fuera de la app URLs https: validas.
function isSafeExternalUrl(url) {
  try {
    return new URL(url).protocol === 'https:'
  } catch {
    return false
  }
}

// La ventana solo puede navegar dentro de la propia app: mismo origen que el
// servidor de Vite en desarrollo o el mismo index.html empaquetado (file:// no
// tiene origen comparable, por eso se compara la ruta).
function isAppUrl(targetUrl, appUrl) {
  try {
    const target = new URL(targetUrl)
    const base = new URL(appUrl)
    if (base.protocol === 'file:') {
      return target.protocol === 'file:' && target.pathname === base.pathname
    }
    return target.origin === base.origin
  } catch {
    return false
  }
}

let mainWindow = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 700,
    show: false,
    autoHideMenuBar: true,
    icon,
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

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  const appUrl =
    is.dev && process.env['ELECTRON_RENDERER_URL']
      ? process.env['ELECTRON_RENDERER_URL']
      : pathToFileURL(join(__dirname, '../renderer/index.html')).href

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAppUrl(event.url ?? url, appUrl)) {
      event.preventDefault()
    }
  })

  if (is.dev) {
    // Reenvía los console.log del Renderer a la terminal del Main Process,
    // util para verificar en Fase 1 que React renderiza y el IPC responde.
    mainWindow.webContents.on('console-message', (event) => {
      console.log(`[renderer] ${event.message}`)
    })
  }

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(appUrl)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore()
  }
  mainWindow.show()
  mainWindow.focus()
}

// Una sola instancia: dos procesos escribiendo la misma BD SQLite (y creando
// backups a la vez) es justo lo que hay que evitar.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    focusMainWindow()
  })

  app.whenReady().then(async () => {
    electronApp.setAppUserModelId('com.consultorio.inventario')

    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
    })

    const { databasePath, backupsDir } = resolveDataPaths()

    // Orden del contrato C9: carpeta de backups, copia previa y solo entonces
    // initDatabase(), que migra. Sin copia previa no se migra.
    try {
      configureBackupsDir(backupsDir)
      const result = await backupBeforeMigration(databasePath)
      if (result.created) {
        console.log('[backup] Copia previa a la migracion creada:', result.fileName)
      }
    } catch (error) {
      console.error('[backup] Error al crear la copia previa a la migracion:', error)
      const damaged = error?.code === DAMAGED_DATABASE_CODE
      dialog.showErrorBox(
        damaged ? 'No se pudo abrir la base de datos' : 'No se pudo preparar la actualización',
        (damaged
          ? 'El archivo de datos está dañado, así que la aplicación se cerrará. ' +
            'No se modificó nada.\n\n' +
            'Pide ayuda técnica para recuperar una copia de seguridad.\n\n'
          : 'No se pudo crear la copia de seguridad previa a la actualización, así que la ' +
            'aplicación se cerrará. Tus datos no se modificaron.\n\n' +
            'Revisa que haya espacio libre en el disco y vuelve a abrir la aplicación. ' +
            'Si el problema continúa, pide ayuda técnica.\n\n') +
          `Archivo: ${databasePath}\n\n` +
          `Detalle: ${error?.message ?? error}`
      )
      app.quit()
      return
    }

    try {
      initDatabase(databasePath)
      console.log('[main] Conexion SQLite (better-sqlite3) establecida:', databasePath)
    } catch (error) {
      // Sin BD no hay app: ni ventana ni backup automatico (copiar una BD que no
      // abre no protege nada). El archivo queda intacto para poder recuperarlo.
      console.error('[main] Error al abrir la base de datos:', error)
      dialog.showErrorBox(
        'No se pudo abrir la base de datos',
        `La aplicacion se cerrara sin modificar el archivo.\n\n` +
          `Archivo: ${databasePath}\n\n` +
          `Detalle: ${error?.message ?? error}`
      )
      app.quit()
      return
    }

    registerIpcHandlers()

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
}
