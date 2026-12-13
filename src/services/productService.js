// Adaptador hacia window.api. Sin logica de negocio (ver seccion 5.1 de PROYECT_SPEC.md):
// solo traduce llamadas de la UI en invocaciones IPC y devuelve el resultado tal cual.

export function getAll() {
  return window.api.products.getAll()
}

export function search(term) {
  return window.api.products.search(term)
}

export function getById(id) {
  return window.api.products.getById(id)
}

export function create(payload) {
  return window.api.products.create(payload)
}

export function update(id, payload) {
  return window.api.products.update(id, payload)
}

export function remove(id) {
  return window.api.products.remove(id)
}
