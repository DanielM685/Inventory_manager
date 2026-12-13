import { useState } from 'react'

function MovementForm({ title, actionLabel, savingLabel, products, submitting, onSubmit }) {
  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    if (!productId || !quantity) return

    const success = await onSubmit(Number(productId), Number(quantity))
    if (success) {
      setProductId('')
      setQuantity('')
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
    >
      <h2 className="text-lg font-semibold text-slate-800">{title}</h2>

      <label className="flex flex-col gap-1 text-sm text-slate-600">
        Producto
        <select
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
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

      <label className="flex flex-col gap-1 text-sm text-slate-600">
        Cantidad
        <input
          type="number"
          min="1"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className="rounded border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          disabled={submitting}
          required
        />
      </label>

      <div className="mt-1 flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? savingLabel : actionLabel}
        </button>
      </div>
    </form>
  )
}

export default MovementForm
