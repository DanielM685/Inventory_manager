import { useState } from 'react'
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  FIELD,
  HINT,
  LABEL,
  PANEL,
  SECTION_TITLE
} from './styles'

const emptyForm = {
  name: '',
  category: '',
  quantity: 0,
  minimum_quantity: 0,
  cost_price: 0,
  sale_price: 0
}

function toFormState(initialProduct) {
  return initialProduct
    ? {
        name: initialProduct.name,
        category: initialProduct.category ?? '',
        quantity: initialProduct.quantity,
        minimum_quantity: initialProduct.minimum_quantity,
        cost_price: initialProduct.cost_price,
        sale_price: initialProduct.sale_price
      }
    : emptyForm
}

function ProductForm({ initialProduct, submitting, onSubmit, onCancel }) {
  const isEditing = Boolean(initialProduct)
  const [form, setForm] = useState(() => toFormState(initialProduct))

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    onSubmit({
      name: form.name,
      category: form.category,
      quantity: Number(form.quantity),
      minimum_quantity: Number(form.minimum_quantity),
      cost_price: Number(form.cost_price),
      sale_price: Number(form.sale_price)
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

        {isEditing ? (
          <div className={LABEL}>
            Cantidad actual
            <p className="flex h-[42px] items-center justify-end border-b border-ink-300 px-3 text-[15px] font-semibold tabular-nums text-ink-900">
              {form.quantity} unidades
            </p>
          </div>
        ) : (
          <label className={LABEL}>
            Cantidad inicial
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
          Cantidad mínima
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
          Costo de compra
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
        <label className={LABEL}>
          Precio de venta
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
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div className={`flex max-w-[68ch] flex-1 basis-80 flex-col gap-1.5 ${HINT}`}>
          {isEditing && (
            <p>La cantidad se modifica solo registrando entradas o salidas en Movimientos.</p>
          )}
          <p>
            Montos en pesos, sin decimales. Puedes ajustarlos cuando quieras — la venta guarda el
            precio y el costo del momento en que se registra, así que cambiarlos aquí no afecta
            ventas ya hechas.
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
