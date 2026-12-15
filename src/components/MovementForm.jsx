import { useState } from 'react'
import PropTypes from 'prop-types'

function MovementForm({
  title,
  actionLabel,
  savingLabel,
  products,
  submitting,
  onSubmit,
  variant
}) {
  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState('')

  const isEntry = variant === 'entry'
  const accent = isEntry
    ? {
        badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
        badgeLabel: 'Entrada',
        icon: '+',
        button: 'bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500',
        ring: 'focus:border-emerald-500 focus:ring-emerald-500/30'
      }
    : {
        badge: 'bg-rose-50 text-rose-700 ring-rose-200',
        badgeLabel: 'Salida',
        icon: '−',
        button: 'bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-500',
        ring: 'focus:border-rose-500 focus:ring-rose-500/30'
      }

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
      className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {isEntry
              ? 'Suma unidades al inventario disponible.'
              : 'Descuenta unidades del inventario disponible.'}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${accent.badge}`}
        >
          <span aria-hidden="true" className="text-sm leading-none">
            {accent.icon}
          </span>
          {accent.badgeLabel}
        </span>
      </div>

      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Producto
        <select
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          className={`rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 shadow-sm transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 ${accent.ring}`}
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

      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Cantidad
        <input
          type="number"
          min="1"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="0"
          className={`rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 shadow-sm transition placeholder:text-slate-400 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 ${accent.ring}`}
          disabled={submitting}
          required
        />
      </label>

      <div className="mt-auto flex justify-end border-t border-slate-100 pt-4">
        <button
          type="submit"
          disabled={submitting}
          className={`inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${accent.button}`}
        >
          {submitting ? savingLabel : actionLabel}
        </button>
      </div>
    </form>
  )
}

MovementForm.propTypes = {
  title: PropTypes.string.isRequired,
  actionLabel: PropTypes.string.isRequired,
  savingLabel: PropTypes.string.isRequired,
  products: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
      name: PropTypes.string.isRequired,
      quantity: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired
    })
  ).isRequired,
  submitting: PropTypes.bool.isRequired,
  onSubmit: PropTypes.func.isRequired,
  variant: PropTypes.oneOf(['entry', 'exit']).isRequired
}

export default MovementForm
