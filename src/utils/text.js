// Clave de comparacion de nombres de procedimientos (spec 5.4, contrato C16).
// Copia gemela en backend/shared/text.js porque el renderer no importa de backend/.
export function nameKey(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, '')
}
