function formatMoney(amount) {
  return amount.toLocaleString('es-CO')
}

function ProductTable({ products, disabled, onEdit, onDelete }) {
  if (products.length === 0) {
    return <p className="text-sm text-slate-500">No hay productos para mostrar.</p>
  }

  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-slate-200 text-left text-slate-500">
          <th className="py-2 pr-4">Nombre</th>
          <th className="py-2 pr-4">Categoría</th>
          <th className="py-2 pr-4">Cantidad</th>
          <th className="py-2 pr-4">Cantidad mínima</th>
          <th className="py-2 pr-4">Precio de venta</th>
          <th className="py-2 pr-4"></th>
        </tr>
      </thead>
      <tbody>
        {products.map((product) => {
          const isLow = product.quantity <= product.minimum_quantity
          return (
            <tr key={product.id} className="border-b border-slate-100">
              <td className="py-2 pr-4 font-medium text-slate-800">{product.name}</td>
              <td className="py-2 pr-4 text-slate-600">{product.category || '—'}</td>
              <td className="py-2 pr-4">
                <span className={isLow ? 'font-semibold text-red-600' : 'text-slate-700'}>
                  {product.quantity}
                </span>
                {isLow && (
                  <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                    Stock bajo
                  </span>
                )}
              </td>
              <td className="py-2 pr-4 text-slate-600">{product.minimum_quantity}</td>
              <td className="py-2 pr-4 text-slate-600">${formatMoney(product.sale_price)}</td>
              <td className="py-2 pr-4 text-right whitespace-nowrap">
                <button
                  onClick={() => onEdit(product)}
                  disabled={disabled}
                  className="mr-3 text-slate-600 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Editar
                </button>
                <button
                  onClick={() => onDelete(product)}
                  disabled={disabled}
                  className="text-red-600 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Eliminar
                </button>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export default ProductTable
