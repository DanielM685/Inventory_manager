import { join } from 'path'
import { pathToFileURL } from 'url'
import { is } from '@electron-toolkit/utils'

// URL de la app, con el mismo criterio que electron/main.js: servidor de Vite en
// desarrollo o el index.html empaquetado. Los modulos IPC se empaquetan en el
// mismo bundle que main.js (out/main), por eso la ruta relativa es la misma.
function getAppUrl() {
  return is.dev && process.env['ELECTRON_RENDERER_URL']
    ? process.env['ELECTRON_RENDERER_URL']
    : pathToFileURL(join(__dirname, '../renderer/index.html')).href
}

// Mismo criterio que isAppUrl de main.js (file: no tiene origen comparable, se
// compara la ruta).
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

// Solo el frame principal de la app puede invocar IPC: se rechazan subframes y
// cualquier otra pagina que llegara a cargarse en la ventana.
export function isTrustedSender(event) {
  const frame = event?.senderFrame
  if (!frame || frame !== event.sender?.mainFrame) {
    return false
  }
  return isAppUrl(frame.url, getAppUrl())
}

const UNTRUSTED_SENDER_MESSAGE = 'Solicitud no autorizada.'

export function rejectUntrustedSender(event) {
  console.warn('[ipc] Remitente rechazado:', event?.senderFrame?.url ?? '(sin frame)')
  return { success: false, message: UNTRUSTED_SENDER_MESSAGE }
}

// Envoltorio comun para handlers ipcMain.handle(...). No es logica de negocio ni
// pertenece a un dominio: valida el remitente y normaliza como se comunica
// exito/error al Renderer, para no depender del formato de error que Electron
// antepone a las excepciones que cruzan el puente IPC.
export function handleResult(fn) {
  return async (event, ...args) => {
    if (!isTrustedSender(event)) {
      return rejectUntrustedSender(event)
    }
    try {
      const data = await fn(...args)
      return { success: true, data }
    } catch (error) {
      if (error?.name === 'ValidationError') {
        return { success: false, message: error.message }
      }
      console.error('[ipc] Error inesperado:', error)
      return { success: false, message: 'Ocurrió un error inesperado. Intenta nuevamente.' }
    }
  }
}
