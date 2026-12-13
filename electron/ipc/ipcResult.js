// Envoltorio comun para handlers ipcMain.handle(...). No es logica de negocio ni
// pertenece a un dominio: solo normaliza como se comunica exito/error al Renderer,
// para no depender del formato de error que Electron antepone a las excepciones
// que cruzan el puente IPC.
export function handleResult(fn) {
  return async (_event, ...args) => {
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
