// Adaptador hacia window.api. Sin logica de negocio (ver seccion 5.1 de PROYECT_SPEC.md):
// solo traduce llamadas de la UI en invocaciones IPC y devuelve el resultado tal cual.

export function registerEntry(productId, quantity) {
  return window.api.movements.registerEntry(productId, quantity)
}

export function registerExit(productId, quantity) {
  return window.api.movements.registerExit(productId, quantity)
}

export function getPage(options) {
  return window.api.movements.getPage(options)
}

export function getByProduct(productId) {
  return window.api.movements.getByProduct(productId)
}
