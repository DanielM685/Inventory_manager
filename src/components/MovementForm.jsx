import { useState } from 'react'
import DirectionIcon from './DirectionIcon'
import { BUTTON_ENTRY, BUTTON_EXIT, FIELD, HINT, LABEL, PANEL, SELECT } from './styles'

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
    <form onSubmit={handleSubmit} className={`flex flex-col gap-5 ${PANEL}`}>
      <div>
        <h3
          className={`flex items-center gap-2 text-lg font-semibold ${isEntry ? 'text-moss-600' : 'text-sienna-600'}`}
        >
          <DirectionIcon isEntry={isEntry} className="h-5 w-5" />
          {title}
        </h3>
        <p className={`mt-0.5 ${HINT}`}>
          {isEntry
            ? 'Suma unidades al inventario disponible.'
            : 'Descuenta unidades del inventario disponible.'}
        </p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_104px] gap-4">
        <label className={LABEL}>
          Producto
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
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
          Cantidad
          <input
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="0"
            className={`${FIELD} text-right`}
            disabled={submitting}
            required
          />
        </label>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className={`self-end ${isEntry ? BUTTON_ENTRY : BUTTON_EXIT}`}
      >
        {submitting ? savingLabel : actionLabel}
      </button>
    </form>
  )
}

export default MovementForm
