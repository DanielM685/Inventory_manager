export function formatNumber(value) {
  return value.toLocaleString('es-CO')
}

export function formatMoney(amount) {
  const sign = amount < 0 ? '−' : ''
  return `${sign}$${formatNumber(Math.abs(amount))}`
}

export function formatPercent(ratio) {
  return `${(ratio * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`
}

// 'YYYY-MM-DD' -> 'DD/MM/YYYY'. Se reordena el texto en vez de usar Date para
// que la zona horaria no pueda cambiar el dia.
export function formatIsoDate(isoDate) {
  return isoDate.split('-').reverse().join('/')
}
