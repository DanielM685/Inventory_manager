// Adaptador hacia window.api. Sin logica de negocio (ver seccion 5.1 de PROYECT_SPEC.md):
// solo traduce llamadas de la UI en invocaciones IPC y devuelve el resultado tal cual.

export function list() {
  return window.api.procedures.templates.list()
}

export function create(payload) {
  return window.api.procedures.templates.create(payload)
}

export function update(id, payload) {
  return window.api.procedures.templates.update(id, payload)
}

export function remove(id) {
  return window.api.procedures.templates.remove(id)
}
