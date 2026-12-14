function formatMoney(amount) {
  return amount.toLocaleString('es-CO')
}

function getStockLevel(quantity, minimum) {
  if (quantity <= 0) return 'agotado'
  if (quantity <= minimum) return 'bajo'
  return 'normal'
}

const stockStyles = {
  agotado: {
    label: 'Agotado',
    badge: 'bg-red-50 text-red-700 ring-red-200',
    dot: 'bg-red-500',
    value: 'text-red-600'
  },
  bajo: {
    label: 'Stock bajo',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
    dot: 'bg-amber-500',
    value: 'text-amber-600'
  },
  normal: {
    label: 'Normal',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dot: 'bg-emerald-500',
    value: 'text-slate-800'
  }
}

const actionClass =
  'inline-flex items-center justify-center rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50'

function ProductTable({ products, disabled, onEdit, onDelete }) {
  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-1 px-5 py-12 text-center">
        <span className="mb-1 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5"
            aria-hidden="true"
          >
            <path d="M3 8.5 12 4l9 4.5v7L12 20l-9-4.5v-7Z" />
            <path d="m3 8.5 9 4.5 9-4.5" />
            <path d="M12 13v7" />
          </svg>
        </span>
        <p className="text-sm font-medium text-slate-700">No hay productos para mostrar</p>
        <p className="text-xs text-slate-500">
          Ajusta la búsqueda o registra un nuevo producto para comenzar.
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr className="bg-slate-50 text-left text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            <th className="px-5 py-3">Nombre</th>
            <th className="px-5 py-3">Categoría</th>
            <th className="px-5 py-3">Cantidad</th>
            <th className="px-5 py-3">Cantidad mínima</th>
            <th className="px-5 py-3 text-right">Precio de venta</th>
            <th className="px-5 py-3"></th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const level = getStockLevel(product.quantity, product.minimum_quantity)
            const stock = stockStyles[level]
            return (
              <tr
                key={product.id}
                className="border-t border-slate-100 transition-colors hover:bg-slate-50/80"
              >
                <td className="px-5 py-3 font-medium text-slate-800">{product.name}</td>
                <td className="px-5 py-3">
                  {product.category ? (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {product.category}
                    </span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2">
                    <span className={`font-semibold tabular-nums ${stock.value}`}>
                      {product.quantity}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${stock.badge}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${stock.dot}`}
                        aria-hidden="true"
                      />
                      {stock.label}
                    </span>
                  </div>
                </td>
                <td className="px-5 py-3 text-slate-600 tabular-nums">
                  {product.minimum_quantity}
                </td>
                <td className="px-5 py-3 text-right text-slate-700 tabular-nums">
                  ${formatMoney(product.sale_price)}
                </td>
                <td className="px-5 py-3 text-right whitespace-nowrap">
                  <button
                    onClick={() => onEdit(product)}
                    disabled={disabled}
                    className={`${actionClass} mr-2 border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-slate-400`}
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => onDelete(product)}
                    disabled={disabled}
                    className={`${actionClass} border-red-200 text-red-600 hover:border-red-300 hover:bg-red-50 hover:text-red-700 focus-visible:ring-red-400`}
                  >
                    Eliminar
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default ProductTable
