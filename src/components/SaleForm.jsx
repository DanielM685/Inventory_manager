import { useState } from 'react'
import {
  BUTTON_PRIMARY,
  FIELD,
  LABEL,
  PANEL,
  ROW_ACTION_DANGER,
  ROW_ACTION_DEFAULT,
  SECTION_TITLE,
  SELECT
} from './styles'
import { useToday } from '../hooks/useToday'
import { formatMoney, formatQuantity } from '../utils/format'

const emptyLine = { product_id: '', quantity: '', unit_price: '' }

function lineSubtotal(line) {
  const quantity = Number(line.quantity)
  const unitPrice = Number(line.unit_price)
  if (!quantity || !unitPrice) return 0
  return quantity * unitPrice
}

function toIntegerOrKeep(value) {
  const trimmed = String(value ?? '').trim()
  if (/^-?\d+$/.test(trimmed)) return Number(trimmed)
  return trimmed
}

function isBlank(value) {
  return String(value ?? '').trim() === ''
}

// El costo (unit_cost) NO aparece aqui: se resuelve automaticamente en el backend
// a partir de products.cost_price al momento de crear la venta (ver VENTAS_SPEC.md 4.1).
function SaleForm({ products, submitting, onSubmit }) {
  // Solo se guarda la fecha elegida a mano; sin ella, el campo sigue a hoy.
  const [chosenDate, setChosenDate] = useState(null)
  const today = useToday()
  const saleDate = chosenDate ?? today
  const [lines, setLines] = useState([{ ...emptyLine }])

  const hasUnitColumn = products.some((product) => product.unit && product.unit !== 'unidad')
  const gridCols = hasUnitColumn
    ? 'min-[760px]:grid-cols-[minmax(0,1fr)_144px_136px_120px_64px]'
    : 'min-[760px]:grid-cols-[minmax(0,1fr)_96px_136px_120px_64px]'

  function updateLine(index, field, value) {
    setLines((prev) =>
      prev.map((line, i) => {
        if (i !== index) return line
        const updated = { ...line, [field]: value }
        if (field === 'product_id') {
          const product = products.find((p) => String(p.id) === String(value))
          updated.unit_price = product ? product.sale_price : ''
        }
        return updated
      })
    )
  }

  function addLine() {
    setLines((prev) => [...prev, { ...emptyLine }])
  }

  function removeLine(index) {
    setLines((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    // Solo se descartan las lineas del todo vacias. Una linea a medias (producto sin
    // cantidad o cantidad sin producto) se envia tal cual para que el backend la
    // rechace con un mensaje explicito, y un precio vacio nunca se convierte en 0.
    const items = lines
      .filter(
        (line) => !isBlank(line.product_id) || !isBlank(line.quantity) || !isBlank(line.unit_price)
      )
      .map((line) => ({
        product_id: toIntegerOrKeep(line.product_id),
        quantity: toIntegerOrKeep(line.quantity),
        unit_price: toIntegerOrKeep(line.unit_price)
      }))

    if (items.length === 0) return

    const success = await onSubmit({ sale_date: saleDate, items })
    if (success) {
      setLines([{ ...emptyLine }])
      setChosenDate(null)
    }
  }

  return (
    <form onSubmit={handleSubmit} className={PANEL}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h2 className={SECTION_TITLE}>Registrar venta</h2>
        <label className={`${LABEL} w-44`}>
          Fecha de la venta
          <input
            type="date"
            value={saleDate}
            onChange={(e) => setChosenDate(e.target.value)}
            className={FIELD}
            disabled={submitting}
            required
          />
        </label>
      </div>

      <div className="mt-5 flex flex-col gap-3">
        {lines.map((line, index) => {
          const selectedProduct = line.product_id
            ? products.find((product) => String(product.id) === String(line.product_id))
            : undefined
          const unitLabel =
            selectedProduct?.unit && selectedProduct.unit !== 'unidad' ? selectedProduct.unit : null
          const priceText = String(line.unit_price ?? '').trim()
          const hasZeroPriceWarning = Boolean(
            selectedProduct && priceText !== '' && Number(priceText) === 0
          )
          const hasCostWarning = Boolean(selectedProduct && selectedProduct.cost_price === 0)

          const zeroPriceWarningId = `sale-line-${index}-zero-price-warning`
          const costWarningId = `sale-line-${index}-cost-warning`

          // En ventanas anchas las etiquetas de la primera linea sirven de encabezado.
          const caption = index > 0 ? 'min-[760px]:sr-only' : ''
          return (
            <div
              key={index}
              className="flex flex-col gap-1.5 border-b border-ink-300 pb-4 min-[760px]:border-0 min-[760px]:pb-0"
            >
              <div className={`grid grid-cols-2 items-end gap-x-4 gap-y-3 ${gridCols}`}>
                <label className={`${LABEL} col-span-2 min-[760px]:col-span-1`}>
                  <span className={caption}>Producto</span>
                  <select
                    value={line.product_id}
                    onChange={(e) => updateLine(index, 'product_id', e.target.value)}
                    className={SELECT}
                    disabled={submitting}
                    aria-describedby={hasCostWarning ? costWarningId : undefined}
                    required
                  >
                    <option value="" disabled>
                      Selecciona un producto
                    </option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} (stock: {formatQuantity(product.quantity, product.unit)})
                      </option>
                    ))}
                  </select>
                </label>

                <label className={LABEL}>
                  <span className={caption}>Cantidad</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      inputMode="numeric"
                      value={line.quantity}
                      onChange={(e) => updateLine(index, 'quantity', e.target.value)}
                      className={`${FIELD} text-right`}
                      disabled={submitting}
                      required
                    />
                    {hasUnitColumn && (
                      <span
                        className="w-7 shrink-0 text-sm font-medium text-ink-600"
                        aria-hidden={!unitLabel}
                      >
                        {unitLabel ?? ''}
                      </span>
                    )}
                  </div>
                </label>

                <label className={LABEL}>
                  <span className={caption}>Precio de venta</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={line.unit_price}
                    onChange={(e) => updateLine(index, 'unit_price', e.target.value)}
                    className={`${FIELD} text-right`}
                    disabled={submitting}
                    aria-describedby={hasZeroPriceWarning ? zeroPriceWarningId : undefined}
                    required
                  />
                </label>

                <p className="flex h-[42px] items-center text-[15px] font-semibold tabular-nums text-ink-900 min-[760px]:justify-end">
                  {formatMoney(lineSubtotal(line))}
                </p>

                <div className="flex h-[42px] items-center justify-end">
                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLine(index)}
                      disabled={submitting}
                      className={ROW_ACTION_DANGER}
                    >
                      Quitar
                    </button>
                  )}
                </div>
              </div>

              {(hasZeroPriceWarning || hasCostWarning) && (
                <div className="flex flex-col gap-1 pt-0.5 text-sm">
                  {hasCostWarning && (
                    <p id={costWarningId} className="font-medium text-ochre-700">
                      Sin costo de compra: la ganancia se verá más alta de lo real.
                    </p>
                  )}
                  {hasZeroPriceWarning && (
                    <p id={zeroPriceWarningId} className="font-medium text-ochre-700">
                      Esta línea se venderá a $0.
                    </p>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <button
        type="button"
        onClick={addLine}
        disabled={submitting}
        className={`${ROW_ACTION_DEFAULT} -ml-2 mt-3`}
      >
        + Agregar producto
      </button>

      <div className="mt-4 flex flex-wrap items-center justify-end gap-x-6 gap-y-3 border-t border-ink-300 pt-4">
        <p className="text-[22px] font-semibold tabular-nums text-ink-900">
          Total: {formatMoney(lines.reduce((sum, line) => sum + lineSubtotal(line), 0))}
        </p>
        <button type="submit" disabled={submitting} className={BUTTON_PRIMARY}>
          {submitting ? 'Guardando...' : 'Guardar venta'}
        </button>
      </div>
    </form>
  )
}

export default SaleForm
