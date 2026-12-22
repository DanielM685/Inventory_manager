import { useState } from 'react'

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

const labelClass = 'flex flex-col gap-1.5 text-xs font-medium text-slate-600'

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm transition placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/30 focus:outline-none disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-500'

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
    <form
      onSubmit={handleSubmit}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div
        className={`flex items-start gap-3 border-b px-5 py-4 ${
          isEditing ? 'border-amber-100 bg-amber-50/70' : 'border-teal-100 bg-teal-50/70'
        }`}
      >
        <span
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            isEditing ? 'bg-amber-100 text-amber-700' : 'bg-teal-100 text-teal-700'
          }`}
        >
          {isEditing ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="M12 5v14" />
              <path d="M5 12h14" />
            </svg>
          )}
        </span>
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {isEditing ? 'Editar producto' : 'Nuevo producto'}
          </h2>
          <p className="text-xs text-slate-500">
            {isEditing
              ? 'Actualiza los datos del insumo seleccionado.'
              : 'Registra un insumo para incluirlo en el inventario.'}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-5 p-5">
        <label className={labelClass}>
          Nombre
          <input
            type="text"
            value={form.name}
            onChange={(e) => handleChange('name', e.target.value)}
            className={inputClass}
            disabled={submitting}
            required
          />
        </label>

        <label className={labelClass}>
          Categoría
          <input
            type="text"
            value={form.category}
            onChange={(e) => handleChange('category', e.target.value)}
            className={inputClass}
            disabled={submitting}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          {isEditing ? (
            <div className={`${labelClass} sm:col-span-2`}>
              Cantidad actual
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-normal text-slate-600">
                {form.quantity} unidades — se modifica solo registrando entradas o salidas en
                Movimientos
              </span>
            </div>
          ) : (
            <label className={labelClass}>
              Cantidad inicial
              <input
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={form.quantity}
                onChange={(e) => handleChange('quantity', e.target.value)}
                className={inputClass}
                disabled={submitting}
              />
            </label>
          )}

          <label className={`${labelClass} ${isEditing ? 'sm:col-span-2' : ''}`}>
            Cantidad mínima
            <input
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={form.minimum_quantity}
              onChange={(e) => handleChange('minimum_quantity', e.target.value)}
              className={inputClass}
              disabled={submitting}
            />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Costo de compra
            <input
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={form.cost_price}
              onChange={(e) => handleChange('cost_price', e.target.value)}
              className={inputClass}
              disabled={submitting}
            />
          </label>

          <label className={labelClass}>
            Precio de venta
            <input
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={form.sale_price}
              onChange={(e) => handleChange('sale_price', e.target.value)}
              className={inputClass}
              disabled={submitting}
            />
          </label>
        </div>

        <p className="rounded-lg bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-500 ring-1 ring-slate-100">
          Montos en pesos, sin decimales. Puedes ajustarlos cuando quieras — la venta guarda el
          precio y el costo del momento en que se registra, así que cambiarlos aquí no afecta ventas
          ya hechas.
        </p>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear producto'}
          </button>
        </div>
      </div>
    </form>
  )
}

export default ProductForm
