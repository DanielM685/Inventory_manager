import { getDatabase } from '../../database/database.js'
import { ValidationError, isIsoDate, toInteger } from '../../shared/validation.js'
import {
  normalizeDateRange,
  normalizeNonNegativeAmount,
  normalizePage,
  normalizeReportLimit,
  todayLocalIso
} from '../../shared/normalize.js'
import * as proceduresRepository from './proceduresRepository.js'
import * as templatesRepository from './templatesRepository.js'
import {
  createTemplate,
  isBlank,
  normalizeProcedureName,
  resolveSupplies
} from './templatesService.js'
import * as productRepository from '../inventory/productRepository.js'
import * as movementRepository from '../inventory/movementRepository.js'

// Logica de negocio de los procedimientos (contrato C11 de ROADMAP.md,
// PROCEDIMIENTOS_SPEC.md 5). Depende de los repositories de inventory; inventory nunca
// importa nada de aqui, y este dominio no importa nada de sales.

function normalizeProcedureDate(value) {
  if (isBlank(value)) {
    return todayLocalIso()
  }
  if (!isIsoDate(value)) {
    throw new ValidationError('La fecha del procedimiento no es válida. Usa el formato YYYY-MM-DD.')
  }
  return value
}

// Un precio vacio es un error, no una cortesia: la cortesia es un 0 escrito a proposito.
function normalizePrice(value) {
  if (isBlank(value)) {
    throw new ValidationError('El precio es obligatorio. Escribe 0 si fue una cortesía.')
  }
  return normalizeNonNegativeAmount(value, 'El precio')
}

// Atomicidad (ver PROCEDIMIENTOS_SPEC.md 5.1): el procedimiento, sus lineas, las salidas
// de stock y el frecuente opcional ocurren en una unica transaccion. Si algo falla, no
// queda nada guardado.
export function createProcedure(payload) {
  const { name, procedure_date, price, items, save_as_template } = payload ?? {}
  const typedName = normalizeProcedureName(name)
  const validDate = normalizeProcedureDate(procedure_date)
  const validPrice = normalizePrice(price)

  const run = getDatabase().transaction(() => {
    const supplies = resolveSupplies(items)

    // Misma clave, mismo nombre (5.4): manda el frecuente, luego el historial y, si no
    // hay ninguno, lo que se escribio.
    const existingTemplate = templatesRepository.findByNameKey(typedName.name_key)
    const sameKey = existingTemplate ?? proceduresRepository.findLatestByNameKey(typedName.name_key)
    const finalName = sameKey?.name ?? typedName.name

    const { id } = proceduresRepository.insertProcedure({
      name: finalName,
      name_key: typedName.name_key,
      procedure_date: validDate,
      price: validPrice
    })

    const createdItems = supplies.map(({ product, quantity }) => {
      if (quantity > product.quantity) {
        throw new ValidationError(
          `No hay stock suficiente de "${product.name}". Disponible: ${product.quantity}, solicitado: ${quantity}.`
        )
      }

      const movement = movementRepository.insert({
        product_id: product.id,
        type: 'EXIT',
        quantity
      })
      productRepository.updateQuantity(product.id, product.quantity - quantity)

      // unit_cost es una copia de products.cost_price en este instante: no se relee
      // despues. Un costo en 0 (faltante) no bloquea el registro.
      return proceduresRepository.insertItem({
        procedure_id: id,
        product_id: product.id,
        movement_id: movement.id,
        quantity,
        unit_cost: product.cost_price
      })
    })

    const templateCreated = Boolean(save_as_template) && !existingTemplate
    if (templateCreated) {
      createTemplate({
        name: finalName,
        suggested_price: validPrice > 0 ? validPrice : null,
        items
      })
    }

    return {
      procedure: proceduresRepository.findById(id),
      items: createdItems,
      template_created: templateCreated
    }
  })

  return run()
}

// Anulacion (ver PROCEDIMIENTOS_SPEC.md 5.3): deja stock y movimientos como si el
// procedimiento nunca se hubiera registrado. El procedimiento se borra (y en cascada sus
// lineas) ANTES que los movimientos, porque procedure_items.movement_id tiene ON DELETE
// RESTRICT.
export function cancelProcedure(id) {
  const validId = toInteger(id, 'El identificador')

  const run = getDatabase().transaction(() => {
    if (!proceduresRepository.findById(validId)) {
      throw new ValidationError('El procedimiento no existe.')
    }
    const items = proceduresRepository.findItemsByProcedureId(validId)

    for (const item of items) {
      const product = productRepository.findById(item.product_id)
      productRepository.updateQuantity(product.id, product.quantity + item.quantity)
    }

    proceduresRepository.remove(validId)

    for (const item of items) {
      movementRepository.remove(item.movement_id)
    }

    return true
  })

  return run()
}

export function getProceduresPage(options = {}) {
  const { limit, offset } = normalizePage(options ?? {})
  const items = proceduresRepository.findPage({ limit, offset })
  const total = proceduresRepository.countAll()
  return { items, total, limit, offset }
}

export function getProcedureItems(id) {
  return proceduresRepository.findItemsByProcedureId(toInteger(id, 'El identificador'))
}

// average_ticket incluye las cortesias (5.2) y se redondea al peso.
export function getSummary(filters = {}) {
  const summary = proceduresRepository.getSummary(normalizeDateRange(filters ?? {}))
  return {
    ...summary,
    average_ticket: summary.count === 0 ? null : Math.round(summary.revenue / summary.count)
  }
}

export function getTopProcedures(filters = {}) {
  const { from, to, metric, limit } = filters ?? {}
  const range = normalizeDateRange({ from, to })
  return proceduresRepository.getTopProcedures({
    ...range,
    metric,
    limit: normalizeReportLimit(limit)
  })
}

export function getSupplyUsage(filters = {}) {
  const { from, to, metric, limit } = filters ?? {}
  const range = normalizeDateRange({ from, to })
  return proceduresRepository.getSupplyUsage({
    ...range,
    metric,
    limit: normalizeReportLimit(limit)
  })
}
