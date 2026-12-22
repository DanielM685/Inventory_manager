// Adaptador hacia window.api. Sin logica de negocio (ver seccion 5.1 de PROYECT_SPEC.md):
// solo traduce llamadas de la UI en invocaciones IPC y devuelve el resultado tal cual.

export function createManual() {
  return window.api.backup.createManual()
}

export function list() {
  return window.api.backup.list()
}

// Solo el nombre del backup (contrato C5): la app se reinicia ~500 ms despues de responder.
export function restore(fileName) {
  return window.api.backup.restore(fileName)
}

// Main abre el dialogo; devuelve { canceled: true } o lo mismo que restore().
export function restoreFromFile() {
  return window.api.backup.restoreFromFile()
}

// Main abre el dialogo de guardado; devuelve { canceled: true } o { path }.
export function exportCopy() {
  return window.api.backup.exportCopy()
}
