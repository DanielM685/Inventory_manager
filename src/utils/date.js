// Fecha local de hoy en formato YYYY-MM-DD. No usar toISOString(): devuelve la
// fecha en UTC, que en Colombia (UTC-5) ya es "mañana" desde las 19:00.
export function todayIso() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}
