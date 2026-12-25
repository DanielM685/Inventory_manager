// Utilidades para editar y enviar lineas de insumos (contrato C16 de ROADMAP.md).
// Cada linea controlada tiene la forma { key, product_id, quantity } con ambos
// valores como texto para que los campos HTML puedan representar estados vacios
// o intermedios sin convertirlos en 0 ni en NaN.

let nextLineKey = 1

function createLineKey() {
  return `supply-line-${nextLineKey++}`
}

function toText(value) {
  return value === undefined || value === null ? '' : String(value)
}

function parseIntegerOrKeep(value) {
  const trimmed = toText(value).trim()
  if (/^-?\d+$/.test(trimmed)) {
    return Number(trimmed)
  }
  return trimmed
}

export function emptySupplyLine() {
  return {
    key: createLineKey(),
    product_id: '',
    quantity: ''
  }
}

export function linesFromItems(items = []) {
  if (!Array.isArray(items)) return []
  return items.map((item) => ({
    key: createLineKey(),
    product_id: toText(item?.product_id),
    quantity: toText(item?.quantity)
  }))
}

// Descarta unicamente las lineas del todo vacias (sin producto y sin cantidad).
// Una linea a medias (producto sin cantidad, cantidad sin producto o cantidad no
// entera) NO se descarta en silencio: se conserva para que el formulario o el
// backend la rechacen explicitamente (ver resolveSupplies en templatesService.js:
// un product_id vacio falla con «Uno de los insumos no existe.» y una cantidad
// vacia o no entera falla con «... debe ser un número entero.»).
export function toSupplyItems(lines = []) {
  if (!Array.isArray(lines)) return []

  const items = []
  for (const line of lines) {
    const productText = toText(line?.product_id).trim()
    const quantityText = toText(line?.quantity).trim()
    if (productText === '' && quantityText === '') {
      continue
    }

    items.push({
      product_id: parseIntegerOrKeep(productText),
      quantity: parseIntegerOrKeep(quantityText)
    })
  }
  return items
}

// Suma el costo estimado de las lineas que ya tienen producto conocido y cantidad
// entera positiva. Ignora todo lo que aun no se puede calcular y nunca devuelve NaN.
export function linesCost(lines = [], products = []) {
  if (!Array.isArray(lines) || !Array.isArray(products)) return 0

  const productById = new Map(products.map((product) => [String(product.id), product]))
  let total = 0

  for (const line of lines) {
    const productText = toText(line?.product_id).trim()
    const quantityText = toText(line?.quantity).trim()
    if (!productText || !/^\d+$/.test(quantityText)) {
      continue
    }

    const quantity = Number(quantityText)
    if (quantity <= 0) {
      continue
    }

    const product = productById.get(productText)
    if (
      !product ||
      typeof product.cost_price !== 'number' ||
      !Number.isFinite(product.cost_price)
    ) {
      continue
    }

    total += quantity * product.cost_price
  }

  return total
}
