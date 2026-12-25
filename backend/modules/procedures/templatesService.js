import { getDatabase } from '../../database/database.js'
import { ValidationError, toInteger } from '../../shared/validation.js'
import { normalizeNonNegativeAmount, normalizePositiveQuantity } from '../../shared/normalize.js'
import { nameKey } from '../../shared/text.js'
import * as templatesRepository from './templatesRepository.js'
import * as proceduresRepository from './proceduresRepository.js'
import * as productRepository from '../inventory/productRepository.js'

// Logica de negocio de los procedimientos frecuentes (contrato C12 de ROADMAP.md,
// PROCEDIMIENTOS_SPEC.md 5.4 y 5.5). Son una guia: no revisan el stock ni cambian los
// montos o insumos de un procedimiento registrado.

const MAX_NAME_LENGTH = 80

// Devuelve el nombre limpio y su clave. Compartida con proceduresService.js.
export function normalizeProcedureName(value) {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : ''
  if (!name) {
    throw new ValidationError('El nombre del procedimiento es obligatorio.')
  }
  if (name.length > MAX_NAME_LENGTH) {
    throw new ValidationError(
      `El nombre del procedimiento no puede superar ${MAX_NAME_LENGTH} caracteres.`
    )
  }

  // Un nombre hecho solo de tildes sueltas («´») no esta vacio, pero su clave si.
  const key = nameKey(name)
  if (!key) {
    throw new ValidationError('El nombre del procedimiento debe tener letras o números.')
  }
  return { name, name_key: key }
}

export function isBlank(value) {
  return value === undefined || value === null || (typeof value === 'string' && value.trim() === '')
}

// Valida la lista de insumos y devuelve [{ product, quantity }]. No revisa el stock,
// que solo importa al registrar. Compartida con proceduresService.js: debe llamarse
// dentro de la transaccion, porque lee los productos.
export function resolveSupplies(items = []) {
  if (!Array.isArray(items)) {
    throw new ValidationError('La lista de insumos no es válida.')
  }

  const usedProductIds = new Set()

  return items.map((item) => {
    const productId = item?.product_id
    const product =
      typeof productId === 'number' || typeof productId === 'string'
        ? productRepository.findById(productId)
        : undefined
    if (!product) {
      throw new ValidationError('Uno de los insumos no existe.')
    }

    // Se compara product.id y no el valor recibido: 3 y '3' son el mismo producto.
    if (usedProductIds.has(product.id)) {
      throw new ValidationError(`"${product.name}" está repetido. Déjalo en una sola línea.`)
    }
    usedProductIds.add(product.id)

    return {
      product,
      quantity: normalizePositiveQuantity(item.quantity, `La cantidad de "${product.name}"`)
    }
  })
}

// null = sin precio sugerido; 0 = cortesia habitual.
function normalizeSuggestedPrice(value) {
  return isBlank(value) ? null : normalizeNonNegativeAmount(value, 'El precio sugerido')
}

function assertNameIsFree(key, ownId = null) {
  const existing = templatesRepository.findByNameKey(key)
  if (existing && existing.id !== ownId) {
    throw new ValidationError(`Ya existe el procedimiento frecuente "${existing.name}".`)
  }
}

function getExistingTemplate(id) {
  const template = templatesRepository.findById(toInteger(id, 'El identificador'))
  if (!template) {
    throw new ValidationError('El procedimiento frecuente no existe.')
  }
  return template
}

function insertSupplies(templateId, supplies) {
  for (const { product, quantity } of supplies) {
    templatesRepository.insertItem({ template_id: templateId, product_id: product.id, quantity })
  }
}

function withItems(template, rows) {
  const items = rows.map(({ product_id, product_name, product_unit, quantity }) => ({
    product_id,
    product_name,
    product_unit,
    quantity
  }))
  return { ...template, items }
}

export function listTemplates() {
  const itemsByTemplate = Map.groupBy(
    templatesRepository.findAllItems(),
    (item) => item.template_id
  )
  return templatesRepository
    .findAll()
    .map((template) => withItems(template, itemsByTemplate.get(template.id) ?? []))
}

// createProcedure tambien la llama dentro de su transaccion (save_as_template):
// better-sqlite3 convierte la transaccion anidada en un savepoint de la exterior.
export function createTemplate(payload) {
  const { name, suggested_price, items } = payload ?? {}
  const validName = normalizeProcedureName(name)
  const validPrice = normalizeSuggestedPrice(suggested_price)

  const run = getDatabase().transaction(() => {
    assertNameIsFree(validName.name_key)
    const supplies = resolveSupplies(items)

    const template = templatesRepository.insert({ ...validName, suggested_price: validPrice })
    insertSupplies(template.id, supplies)

    // Los procedimientos ya registrados con esa clave adoptan el nombre del frecuente.
    proceduresRepository.renameByNameKey(validName.name_key, validName)

    return withItems(template, templatesRepository.findItemsByTemplateId(template.id))
  })

  return run()
}

export function updateTemplate(id, payload) {
  const { name, suggested_price, items } = payload ?? {}
  const validName = normalizeProcedureName(name)
  const validPrice = normalizeSuggestedPrice(suggested_price)

  const run = getDatabase().transaction(() => {
    const existing = getExistingTemplate(id)
    assertNameIsFree(validName.name_key, existing.id)
    const supplies = resolveSupplies(items)

    const template = templatesRepository.update(existing.id, {
      ...validName,
      suggested_price: validPrice
    })
    templatesRepository.removeItemsByTemplateId(existing.id)
    insertSupplies(existing.id, supplies)

    // El historial sigue al frecuente: reciben el nombre y la clave nuevos tanto los
    // procedimientos con la clave anterior como los que ya usaban la nueva.
    proceduresRepository.renameByNameKey(existing.name_key, validName)

    return withItems(template, templatesRepository.findItemsByTemplateId(existing.id))
  })

  return run()
}

// No toca el historial: los procedimientos registrados conservan nombre y clave.
export function removeTemplate(id) {
  const run = getDatabase().transaction(() => {
    const existing = getExistingTemplate(id)
    return templatesRepository.remove(existing.id)
  })

  return run()
}
