// Adaptador hacia window.api. Sin logica de negocio (ver seccion 5.1 de PROYECT_SPEC.md):
// solo traduce llamadas de la UI en invocaciones IPC y devuelve el resultado tal cual.

export function create(payload) {
  return window.api.procedures.create(payload)
}

export function cancel(id) {
  return window.api.procedures.cancel(id)
}

export function getPage(options) {
  return window.api.procedures.getPage(options)
}

export function getItems(id) {
  return window.api.procedures.getItems(id)
}

export function getTop(filters) {
  return window.api.procedures.getTop(filters)
}

export function getSupplyUsage(filters) {
  return window.api.procedures.getSupplyUsage(filters)
}
