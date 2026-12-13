import { ipcMain } from 'electron'

// Handler de prueba para confirmar el flujo Renderer -> preload -> IPC -> Main.
// No contiene logica de negocio: los handlers reales delegaran a backend/services.
export function registerSystemHandlers() {
  ipcMain.handle('system:ping', () => {
    return { message: 'pong', timestamp: Date.now() }
  })
}
