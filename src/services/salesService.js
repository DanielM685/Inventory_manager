// Adaptador hacia window.api. Sin logica de negocio (ver seccion 5.1 de PROYECT_SPEC.md):
// solo traduce llamadas de la UI en invocaciones IPC y devuelve el resultado tal cual.

export function create(payload) {
  return window.api.sales.create(payload)
}

export function cancel(saleId) {
  return window.api.sales.cancel(saleId)
}

export function getPage(options) {
  return window.api.sales.getPage(options)
}

export function getItems(saleId) {
  return window.api.sales.getItems(saleId)
}

export function getSummary(filters) {
  return window.api.sales.getSummary(filters)
}

export function getTopProducts(filters) {
  return window.api.sales.getTopProducts(filters)
}
