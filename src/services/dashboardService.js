// Adaptador hacia window.api. Sin logica de negocio (ver seccion 5.1 de PROYECT_SPEC.md):
// solo traduce llamadas de la UI en invocaciones IPC y devuelve el resultado tal cual.

export function getSummary() {
  return window.api.dashboard.getSummary()
}

export function getLowStockProducts() {
  return window.api.dashboard.getLowStockProducts()
}

export function getRecentMovements() {
  return window.api.dashboard.getRecentMovements()
}
