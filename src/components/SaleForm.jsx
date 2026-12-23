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
import { todayIso } from '../utils/date'
import { formatMoney } from '../utils/format'

const emptyLine = { product_id: '', quantity: '', unit_price: '' }

function lineSubtotal(line) {
  const quantity = Number(line.quantity)
  const unitPrice = Number(line.unit_price)
  if (!quantity || !unitPrice) return 0
  return quantity * unitPrice
}

// El costo (unit_cost) NO aparece aqui: se resuelve automaticamente en el backend
// a partir de products.cost_price al momento de crear la venta (ver VENTAS_SPEC.md 4.1).
function SaleForm({ products, submitting, onSubmit }) {
  const [saleDate, setSaleDate] = useState(todayIso())
  const [lines, setLines] = useState([{ ...emptyLine }])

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

    const items = lines
      .filter((line) => line.product_id && line.quantity !== '')
      .map((line) => ({
        product_id: Number(line.product_id),
        quantity: Number(line.quantity),
        unit_price: Number(line.unit_price)
      }))

    if (items.length === 0) return

    const success = await onSubmit({ sale_date: saleDate, items })
    if (success) {
      setLines([{ ...emptyLine }])
      setSaleDate(todayIso())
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
            onChange={(e) => setSaleDate(e.target.value)}
            className={FIELD}
            disabled={submitting}
            required
          />
        </label>
      </div>

      <div className="mt-5 flex flex-col gap-3">
        {lines.map((line, index) => {
          // En ventanas anchas las etiquetas de la primera linea sirven de encabezado.
          const caption = index > 0 ? 'min-[760px]:sr-only' : ''
          return (
            <div
              key={index}
              className="grid grid-cols-2 items-end gap-x-4 gap-y-3 border-b border-ink-300 pb-4 min-[760px]:grid-cols-[minmax(0,1fr)_96px_136px_120px_64px] min-[760px]:border-0 min-[760px]:pb-0"
            >
              <label className={`${LABEL} col-span-2 min-[760px]:col-span-1`}>
                <span className={caption}>Producto</span>
                <select
                  value={line.product_id}
                  onChange={(e) => updateLine(index, 'product_id', e.target.value)}
                  className={SELECT}
                  disabled={submitting}
                  required
                >
                  <option value="" disabled>
                    Selecciona un producto
                  </option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} (stock: {product.quantity})
                    </option>
                  ))}
                </select>
              </label>

              <label className={LABEL}>
                <span className={caption}>Cantidad</span>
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
