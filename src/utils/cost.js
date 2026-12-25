const INTEGER_STRING = /^[+-]?\d+$/

function parseInteger(value) {
  let candidate = null

  if (typeof value === 'number') {
    candidate = value
  } else if (typeof value === 'string' && INTEGER_STRING.test(value.trim())) {
    candidate = Number(value.trim())
  }

  if (candidate === null || !Number.isSafeInteger(candidate)) {
    return null
  }

  return candidate === 0 ? 0 : candidate
}

// Costo por unidad redondeado al peso (spec 3.3, contrato C16).
// Si el costo del frasco es > 0 el minimo es $1 para no confundirlo con costo faltante.
export function unitCostFromPack(packCost, packUnits) {
  const cost = parseInteger(packCost)
  const units = parseInteger(packUnits)

  if (cost === null || units === null || cost < 0 || units < 1) {
    return null
  }

  if (cost === 0) {
    return 0
  }

  return Math.max(1, Math.round(cost / units))
}
