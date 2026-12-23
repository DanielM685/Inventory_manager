import { useState } from 'react'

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
        badge: 'bg-moss-50 text-moss-700 ring-moss-200',
        badgeLabel: 'Entrada',
        icon: '+',
        button: 'bg-moss-600 hover:bg-moss-700 focus-visible:ring-moss-500',
        ring: 'focus:border-moss-500 focus:ring-moss-500/30'
      }
    : {
        badge: 'bg-sienna-50 text-sienna-700 ring-sienna-200',
        badgeLabel: 'Salida',
        icon: '−',
        button: 'bg-sienna-600 hover:bg-sienna-700 focus-visible:ring-sienna-500',
        ring: 'focus:border-sienna-500 focus:ring-sienna-500/30'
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
      className="flex flex-col gap-4 rounded-xl border border-ink-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink-900">{title}</h2>
          <p className="mt-0.5 text-xs text-ink-500">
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

      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-700">
        Producto
        <select
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          className={`rounded-lg border border-ink-300 bg-white px-3 py-2.5 text-sm text-ink-800 shadow-sm transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-ink-100 disabled:text-ink-500 ${accent.ring}`}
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

      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-700">
        Cantidad
        <input
          type="number"
          min="1"
          step="1"
          inputMode="numeric"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="0"
          className={`rounded-lg border border-ink-300 bg-white px-3 py-2.5 text-sm text-ink-800 shadow-sm transition placeholder:text-ink-400 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-ink-100 disabled:text-ink-500 ${accent.ring}`}
          disabled={submitting}
          required
        />
      </label>

      <div className="mt-auto flex justify-end border-t border-ink-100 pt-4">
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

export default MovementForm
