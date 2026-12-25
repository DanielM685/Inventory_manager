import { useRef, useState } from 'react'
import Alert from './Alert'
import SupplyLines from './SupplyLines'
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  FIELD,
  HINT,
  LABEL,
  PANEL,
  SECTION_TITLE
} from './styles'
import { linesFromItems, toSupplyItems } from '../utils/supplyLines'

function formatInitialPrice(value) {
  if (value === null || value === undefined) return ''
  return String(value)
}

function normalizeDisplayName(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

function validateSupplyItems(items) {
  for (const item of items) {
    if (item.product_id === '') {
      return 'Completa el insumo en cada línea o quita las líneas incompletas.'
    }
    if (item.quantity === '') {
      return 'Completa la cantidad en cada línea de insumo o quítala.'
    }
    if (
      typeof item.quantity !== 'number' ||
      !Number.isInteger(item.quantity) ||
      item.quantity <= 0
    ) {
      return 'La cantidad de cada insumo debe ser un número entero mayor que 0.'
    }
  }
  return null
}

function parseSuggestedPrice(rawValue) {
  const trimmed = String(rawValue ?? '').trim()
  if (trimmed === '') {
    return { value: null, error: null }
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      value: null,
      error: 'El precio sugerido debe ser un número entero mayor o igual que 0.'
    }
  }
  return { value: Number(trimmed), error: null }
}

function TemplateForm({
  initialTemplate,
  products,
  productsLoading,
  productsError,
  submitting,
  onSubmit,
  onCancel
}) {
  const isEditing = Boolean(initialTemplate)
  const [name, setName] = useState(() => initialTemplate?.name ?? '')
  const [suggestedPrice, setSuggestedPrice] = useState(() =>
    formatInitialPrice(initialTemplate?.suggested_price)
  )
  const [lines, setLines] = useState(() =>
    initialTemplate ? linesFromItems(initialTemplate.items) : []
  )
  const [formError, setFormError] = useState(null)
  const [formErrorAttempt, setFormErrorAttempt] = useState(0)
  const priceInputRef = useRef(null)

  function showFormError(message) {
    setFormError(message)
    setFormErrorAttempt((attempt) => attempt + 1)
  }

  const nameChanged =
    isEditing && normalizeDisplayName(name) !== normalizeDisplayName(initialTemplate.name)

  function handleNameChange(value) {
    setName(value)
    if (formError) setFormError(null)
  }

  function handlePriceChange(value) {
    setSuggestedPrice(value)
    if (formError) setFormError(null)
  }

  function handleLinesChange(nextLines) {
    setLines(nextLines)
    if (formError) setFormError(null)
  }

  function handleSubmit(event) {
    event.preventDefault()

    const cleanName = normalizeDisplayName(name)
    if (!cleanName) {
      showFormError('El nombre del procedimiento es obligatorio.')
      return
    }

    if (priceInputRef.current?.validity?.badInput) {
      showFormError('El precio sugerido debe ser un número entero mayor o igual que 0.')
      return
    }

    const parsedPrice = parseSuggestedPrice(suggestedPrice)
    if (parsedPrice.error) {
      showFormError(parsedPrice.error)
      return
    }

    const quantityInputs = event.currentTarget.querySelectorAll('input[id$="-quantity"]')
    const hasBadQuantity = Array.from(quantityInputs).some((input) => input.validity?.badInput)
    if (hasBadQuantity) {
      showFormError('La cantidad de cada insumo debe ser un número entero mayor que 0.')
      return
    }

    const items = toSupplyItems(lines)
    const itemsError = validateSupplyItems(items)
    if (itemsError) {
      showFormError(itemsError)
      return
    }

    setFormError(null)
    onSubmit({
      name: cleanName,
      suggested_price: parsedPrice.value,
      items
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={PANEL}>
      <h2 className={SECTION_TITLE}>
        {isEditing ? 'Editar procedimiento frecuente' : 'Nuevo procedimiento frecuente'}
      </h2>
      <p className={`mt-0.5 ${HINT}`}>
        {isEditing
          ? 'Actualiza el nombre, el precio sugerido o los insumos habituales.'
          : 'Guarda una guía con el precio sugerido y los insumos que usas habitualmente.'}
      </p>

      {formError && (
        <div className="mt-4">
          <Alert key={formErrorAttempt} type="error" scrollOnShow>
            {formError}
          </Alert>
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-x-4 gap-y-5 min-[760px]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="template-name" className={LABEL}>
            Nombre
            <input
              id="template-name"
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              className={`${FIELD} scroll-mt-48`}
              disabled={submitting}
              autoFocus
              required
              aria-describedby={nameChanged ? 'template-name-change-warning' : undefined}
            />
          </label>
          {nameChanged && (
            <p id="template-name-change-warning" className="text-sm font-medium text-ochre-700">
              El nombre también cambiará en los procedimientos ya registrados.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="template-suggested-price" className={LABEL}>
            Precio sugerido (opcional)
            <input
              ref={priceInputRef}
              id="template-suggested-price"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={suggestedPrice}
              onChange={(e) => handlePriceChange(e.target.value)}
              placeholder="Sin precio sugerido"
              className={`${FIELD} text-right`}
              disabled={submitting}
            />
          </label>
          <p className={HINT}>Déjalo vacío si varía. Usa 0 si suele ser de cortesía.</p>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-2.5 border-t border-ink-200 pt-5">
        <h3 className="text-[15px] font-semibold text-ink-900">Insumos habituales</h3>

        {productsError && <Alert type="error">{productsError}</Alert>}
        {productsLoading && products.length === 0 && <p className={HINT}>Cargando productos...</p>}

        <SupplyLines
          products={products}
          lines={lines}
          onChange={handleLinesChange}
          disabled={submitting}
          showStock={false}
          showCost={false}
        />
      </div>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <p className={`max-w-[64ch] flex-1 basis-72 ${HINT}`}>
          Los procedimientos frecuentes son una guía: no revisan el stock ni cambian los montos ni
          los insumos de los procedimientos ya registrados.
        </p>
        <div className="ml-auto flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className={BUTTON_SECONDARY}
          >
            Cancelar
          </button>
          <button type="submit" disabled={submitting} className={BUTTON_PRIMARY}>
            {submitting ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear frecuente'}
          </button>
        </div>
      </div>
    </form>
  )
}

export default TemplateForm
