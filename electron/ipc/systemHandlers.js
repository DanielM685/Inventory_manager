import { ipcMain } from 'electron'
import { isTrustedSender, rejectUntrustedSender } from './ipcResult.js'

// Handler de prueba para confirmar el flujo Renderer -> preload -> IPC -> Main.
// No contiene logica de negocio: los handlers reales delegaran a backend/services.
export function registerSystemHandlers() {
  ipcMain.handle('system:ping', (event) => {
    if (!isTrustedSender(event)) {
      return rejectUntrustedSender(event)
    }
    return { message: 'pong', timestamp: Date.now() }
  })
}
