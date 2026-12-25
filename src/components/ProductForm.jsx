import { useState } from 'react'
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  FIELD,
  HINT,
  LABEL,
  PANEL,
  SECTION_TITLE,
  SELECT
} from './styles'
import { UNIT_OPTIONS } from '../utils/units'
import { unitCostFromPack } from '../utils/cost'
import { formatMoney, formatNumber, formatQuantity } from '../utils/format'

const emptyForm = {
  name: '',
  category: '',
  unit: 'unidad',
  quantity: 0,
  minimum_quantity: 0,
  cost_price: 0,
  is_sellable: false,
  sale_price: 0
}

function toFormState(initialProduct) {
  return initialProduct
    ? {
        name: initialProduct.name,
        category: initialProduct.category ?? '',
        unit: initialProduct.unit ?? 'unidad',
        quantity: initialProduct.quantity,
        minimum_quantity: initialProduct.minimum_quantity,
        cost_price: initialProduct.cost_price,
        is_sellable: Boolean(initialProduct.is_sellable),
        sale_price: initialProduct.sale_price
      }
    : emptyForm
}

function formatExactPerMl(value) {
  return `$${value.toLocaleString('es-CO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`
}

function getUnitLabel(unit) {
  return UNIT_OPTIONS.find((option) => option.value === unit)?.label ?? unit
}

function ProductForm({ initialProduct, submitting, onSubmit, onCancel }) {
  const isEditing = Boolean(initialProduct)
  const unitLocked = isEditing && Number(initialProduct.quantity) > 0
  const [form, setForm] = useState(() => toFormState(initialProduct))
  const [packCost, setPackCost] = useState('')
  const [packUnits, setPackUnits] = useState('')
  const [packFeedback, setPackFeedback] = useState(null)

  const isMl = form.unit === 'mL'
  const originalUnit = initialProduct?.unit ?? 'unidad'
  const showUnitNotice = isEditing && !unitLocked && form.unit !== originalUnit
  const quantityLabel = isEditing
    ? 'Cantidad actual'
    : isMl
      ? 'Cantidad inicial (mL)'
      : 'Cantidad inicial'
  const minimumLabel = isMl ? 'Cantidad mínima (mL)' : 'Cantidad mínima'
  const costLabel = isMl ? 'Costo de compra por mL' : 'Costo de compra'
  const salePriceLabel = isMl ? 'Precio de venta por mL' : 'Precio de venta'

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (field === 'cost_price') {
      setPackFeedback(null)
    }
    if (field === 'unit' && value !== 'mL') {
      setPackCost('')
      setPackUnits('')
      setPackFeedback(null)
    }
  }

  function applyPackCalculation(nextPackCost, nextPackUnits) {
    const trimmedCost = String(nextPackCost).trim()
    const trimmedUnits = String(nextPackUnits).trim()

    if (!trimmedCost || !trimmedUnits) {
      setPackFeedback(null)
      return
    }

    const computed = unitCostFromPack(trimmedCost, trimmedUnits)
    if (computed === null) {
      setPackFeedback({
        type: 'error',
        message: 'Ingresa el costo en pesos enteros (0 o más) y los mL como entero mayor que 0.'
      })
      return
    }

    const numericCost = Number(trimmedCost)
    const numericUnits = Number(trimmedUnits)
    const exact = numericCost / numericUnits

    setForm((prev) => ({ ...prev, cost_price: computed }))

    if (numericCost === 0) {
      setPackFeedback({
        type: 'info',
        message: 'Costo aplicado: $0 por mL.'
      })
      return
    }

    if (Math.round(exact) < 1) {
      setPackFeedback({
        type: 'info',
        message: `Se aplicó el mínimo de $1 por mL (exacto: ${formatExactPerMl(exact)}) para no confundirlo con un costo faltante.`
      })
      return
    }

    if (Math.abs(computed - exact) < 1e-9) {
      setPackFeedback({
        type: 'info',
        message: `Costo calculado: ${formatMoney(computed)} por mL (sin redondeo).`
      })
      return
    }

    setPackFeedback({
      type: 'info',
      message: `Redondeado de ${formatExactPerMl(exact)} a ${formatMoney(computed)} por mL.`
    })
  }

  function handlePackCostChange(value) {
    setPackCost(value)
    applyPackCalculation(value, packUnits)
  }

  function handlePackUnitsChange(value) {
    setPackUnits(value)
    applyPackCalculation(packCost, value)
  }

  function handleSubmit(event) {
    event.preventDefault()
    onSubmit({
      name: form.name,
      category: form.category,
      unit: form.unit,
      quantity: Number(form.quantity),
      minimum_quantity: Number(form.minimum_quantity),
      cost_price: Number(form.cost_price),
      is_sellable: Boolean(form.is_sellable),
      sale_price: form.is_sellable ? Number(form.sale_price) : 0
    })
  }

  return (
    <form onSubmit={handleSubmit} className={PANEL}>
      <h2 className={SECTION_TITLE}>{isEditing ? 'Editar producto' : 'Nuevo producto'}</h2>
      <p className={`mt-0.5 ${HINT}`}>
        {isEditing
          ? 'Actualiza los datos del insumo seleccionado.'
          : 'Registra un insumo para incluirlo en el inventario.'}
      </p>

      <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 min-[860px]:grid-cols-4">
        <label className={`${LABEL} col-span-2`}>
          Nombre
          {/* El foco lleva la vista al formulario al editar desde el final de la lista. */}
          <input
            type="text"
            value={form.name}
            onChange={(e) => handleChange('name', e.target.value)}
            className={`${FIELD} scroll-mt-48`}
            disabled={submitting}
            autoFocus
            required
          />
        </label>

        <label className={`${LABEL} col-span-2`}>
          Categoría
          <input
            type="text"
            value={form.category}
            onChange={(e) => handleChange('category', e.target.value)}
            className={FIELD}
            disabled={submitting}
          />
        </label>

        {unitLocked ? (
          <div className={LABEL}>
            Unidad
            <p className="flex h-[42px] items-center border-b border-ink-300 px-3 text-[15px] font-semibold text-ink-900">
              {getUnitLabel(form.unit)}
            </p>
          </div>
        ) : (
          <label className={LABEL}>
            Unidad
            <select
              value={form.unit}
              onChange={(e) => handleChange('unit', e.target.value)}
              className={SELECT}
              disabled={submitting}
            >
              {UNIT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}

        {isEditing ? (
          <div className={LABEL}>
            {quantityLabel}
            <p className="flex h-[42px] items-center justify-end border-b border-ink-300 px-3 text-[15px] font-semibold tabular-nums text-ink-900">
              {isMl
                ? formatQuantity(Number(form.quantity), form.unit)
                : `${formatNumber(Number(form.quantity))} unidades`}
            </p>
          </div>
        ) : (
          <label className={LABEL}>
            {quantityLabel}
            <input
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={form.quantity}
              onChange={(e) => handleChange('quantity', e.target.value)}
              className={`${FIELD} text-right`}
              disabled={submitting}
            />
          </label>
        )}

        <label className={LABEL}>
          {minimumLabel}
          <input
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={form.minimum_quantity}
            onChange={(e) => handleChange('minimum_quantity', e.target.value)}
            className={`${FIELD} text-right`}
            disabled={submitting}
          />
        </label>

        <label className={LABEL}>
          {costLabel}
          <input
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={form.cost_price}
            onChange={(e) => handleChange('cost_price', e.target.value)}
            className={`${FIELD} text-right`}
            disabled={submitting}
          />
        </label>
      </div>

      {showUnitNotice && (
        <p role="status" className={`mt-3 ${HINT}`}>
          Si este producto está en un procedimiento frecuente, revisa allí la cantidad.
        </p>
      )}

      {isMl && (
        <div className="mt-5 rounded-lg border border-ink-200 bg-ink-50 p-4">
          <p className="text-sm font-semibold text-ink-800">Calcular desde el frasco</p>
          <p className={`mt-0.5 ${HINT}`}>
            Ayuda opcional para obtener el costo por mL. Solo se guarda el resultado.
          </p>
          <div className="mt-3 grid grid-cols-1 items-end gap-x-4 gap-y-3 min-[640px]:grid-cols-2">
            <label className={LABEL}>
              Costo del frasco
              <input
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                placeholder="Ej. 35000"
                value={packCost}
                onChange={(e) => handlePackCostChange(e.target.value)}
                className={`${FIELD} text-right`}
                disabled={submitting}
              />
            </label>
            <label className={LABEL}>
              mL por frasco
              <input
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                placeholder="Ej. 30"
                value={packUnits}
                onChange={(e) => handlePackUnitsChange(e.target.value)}
                className={`${FIELD} text-right`}
                disabled={submitting}
              />
            </label>
          </div>
          {packFeedback && (
            <p
              className={`mt-2.5 text-sm font-medium ${
                packFeedback.type === 'error' ? 'text-brick-600' : 'text-ink-700'
              }`}
              role={packFeedback.type === 'error' ? 'alert' : 'status'}
            >
              {packFeedback.message}
            </p>
          )}
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 items-end gap-x-4 gap-y-4 min-[860px]:grid-cols-4">
        <label className="flex min-h-[42px] cursor-pointer items-center gap-2.5 text-sm font-medium text-ink-800 min-[860px]:col-span-2">
          <input
            type="checkbox"
            checked={form.is_sellable}
            onChange={(e) => handleChange('is_sellable', e.target.checked)}
            disabled={submitting}
            className="h-4 w-4 rounded border-ink-400 text-brown-600 accent-brown-600"
          />
          También se vende suelto
        </label>

        {form.is_sellable && (
          <label className={`${LABEL} min-[860px]:col-start-3`}>
            {salePriceLabel}
            <input
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={form.sale_price}
              onChange={(e) => handleChange('sale_price', e.target.value)}
              className={`${FIELD} text-right`}
              disabled={submitting}
            />
          </label>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className={`flex max-w-[68ch] flex-1 basis-80 flex-col gap-1.5 ${HINT}`}>
          {isEditing && (
            <p>La cantidad se modifica solo registrando entradas o salidas en Movimientos.</p>
          )}
          <p>
            Montos en pesos, sin decimales. Puedes ajustarlos cuando quieras — la venta y el
            procedimiento guardan el costo del momento en que se registran, así que cambiarlos aquí
            no afecta registros ya hechos.
          </p>
        </div>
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
            {submitting ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear producto'}
          </button>
        </div>
      </div>
    </form>
  )
}

export default ProductForm
