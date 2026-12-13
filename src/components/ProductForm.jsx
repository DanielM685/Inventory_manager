import { useEffect, useState } from 'react'

const emptyForm = {
  name: '',
  category: '',
  quantity: 0,
  minimum_quantity: 0,
  cost_price: 0,
  sale_price: 0
}

function ProductForm({ initialProduct, submitting, onSubmit, onCancel }) {
  const isEditing = Boolean(initialProduct)
  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    setForm(
      initialProduct
        ? {
            name: initialProduct.name,
            category: initialProduct.category ?? '',
            quantity: initialProduct.quantity,
            minimum_quantity: initialProduct.minimum_quantity,
            cost_price: initialProduct.cost_price,
            sale_price: initialProduct.sale_price
          }
        : emptyForm
    )
  }, [initialProduct])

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
      className={`flex flex-col gap-3 rounded-lg border border-slate-200 border-l-4 bg-white p-4 shadow-sm ${
        isEditing ? 'border-l-amber-400' : 'border-l-slate-800'
      }`}
    >
      <h2 className="text-lg font-semibold text-slate-800">
        {isEditing ? 'Editar producto' : 'Nuevo producto'}
      </h2>

      <label className="flex flex-col gap-1 text-sm text-slate-600">
        Nombre
        <input
          type="text"
          value={form.name}
          onChange={(e) => handleChange('name', e.target.value)}
          className="rounded border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          disabled={submitting}
          required
        />
      </label>

      <label className="flex flex-col gap-1 text-sm text-slate-600">
        Categoría
        <input
          type="text"
          value={form.category}
          onChange={(e) => handleChange('category', e.target.value)}
          className="rounded border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          disabled={submitting}
        />
      </label>

      {isEditing ? (
        <div className="flex flex-col gap-1 text-sm text-slate-600">
          Cantidad actual
          <span className="rounded bg-slate-100 px-3 py-2 text-sm text-slate-500">
            {form.quantity} unidades — se modifica solo registrando entradas o salidas en Movimientos
          </span>
        </div>
      ) : (
        <label className="flex flex-col gap-1 text-sm text-slate-600">
          Cantidad inicial
          <input
            type="number"
            min="0"
            value={form.quantity}
            onChange={(e) => handleChange('quantity', e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            disabled={submitting}
          />
        </label>
      )}

      <label className="flex flex-col gap-1 text-sm text-slate-600">
        Cantidad mínima
        <input
          type="number"
          min="0"
          value={form.minimum_quantity}
          onChange={(e) => handleChange('minimum_quantity', e.target.value)}
          className="rounded border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          disabled={submitting}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-sm text-slate-600">
          Costo de compra
          <input
            type="number"
            min="0"
            value={form.cost_price}
            onChange={(e) => handleChange('cost_price', e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            disabled={submitting}
          />
        </label>

        <label className="flex flex-col gap-1 text-sm text-slate-600">
          Precio de venta
          <input
            type="number"
            min="0"
            value={form.sale_price}
            onChange={(e) => handleChange('sale_price', e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            disabled={submitting}
          />
        </label>
      </div>
      <p className="-mt-2 text-xs text-slate-400">
        Montos en pesos, sin decimales. Puedes ajustarlos cuando quieras — la venta guarda el
        precio y el costo del momento en que se registra, así que cambiarlos aquí no afecta
        ventas ya hechas.
      </p>

      <div className="mt-2 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="rounded px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear producto'}
        </button>
      </div>
    </form>
  )
}

export default ProductForm
