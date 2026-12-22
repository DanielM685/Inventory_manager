import { useState } from 'react'
import { todayIso } from '../utils/date'

const emptyLine = { product_id: '', quantity: '', unit_price: '' }

function formatMoney(amount) {
  return amount.toLocaleString('es-CO')
}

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
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
    >
      <h2 className="text-lg font-semibold text-slate-800">Registrar venta</h2>

      <label className="flex max-w-[12rem] flex-col gap-1 text-sm text-slate-600">
        Fecha de la venta
        <input
          type="date"
          value={saleDate}
          onChange={(e) => setSaleDate(e.target.value)}
          className="rounded border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          disabled={submitting}
          required
        />
      </label>

      <div className="flex flex-col gap-2">
        {lines.map((line, index) => (
          <div
            key={index}
            className="flex flex-wrap items-end gap-2 rounded border border-slate-100 p-2"
          >
            <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-sm text-slate-600">
              Producto
              <select
                value={line.product_id}
                onChange={(e) => updateLine(index, 'product_id', e.target.value)}
                className="rounded border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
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

            <label className="flex w-24 flex-col gap-1 text-sm text-slate-600">
              Cantidad
              <input
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={line.quantity}
                onChange={(e) => updateLine(index, 'quantity', e.target.value)}
                className="rounded border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                disabled={submitting}
                required
              />
            </label>

            <label className="flex w-32 flex-col gap-1 text-sm text-slate-600">
              Precio de venta
              <input
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={line.unit_price}
                onChange={(e) => updateLine(index, 'unit_price', e.target.value)}
                className="rounded border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                disabled={submitting}
                required
              />
            </label>

            <p className="w-24 pb-2 text-sm text-slate-500">${formatMoney(lineSubtotal(line))}</p>

            {lines.length > 1 && (
              <button
                type="button"
                onClick={() => removeLine(index)}
                disabled={submitting}
                className="mb-0.5 text-sm text-red-600 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Quitar
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={addLine}
          disabled={submitting}
          className="text-sm text-slate-600 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          + Agregar producto
        </button>

        <p className="text-sm font-semibold text-slate-800">
          Total: ${formatMoney(lines.reduce((sum, line) => sum + lineSubtotal(line), 0))}
        </p>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Guardando...' : 'Guardar venta'}
        </button>
      </div>
    </form>
  )
}

export default SaleForm
