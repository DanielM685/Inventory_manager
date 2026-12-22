function LowStockTable({ products }) {
  if (products.length === 0) {
    return (
      <p className="text-sm text-emerald-700">
        Todos los productos están por encima de su cantidad mínima.
      </p>
    )
  }

  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-slate-200 text-left text-slate-500 uppercase text-[10px] font-semibold tracking-wider">
          <th className="py-3 px-4 font-medium">Nombre</th>
          <th className="py-3 px-4 text-right font-medium">Cantidad actual</th>
          <th className="py-3 px-4 text-right font-medium">Mínima</th>
          <th className="py-3 px-4 text-right font-medium">Estado</th>
        </tr>
      </thead>
      <tbody>
        {products.map((product) => {
          const isCritical = product.quantity === 0
          return (
            <tr
              key={product.id}
              className={`border-b border-slate-100 transition-colors duration-150 ${isCritical ? 'bg-red-50' : 'hover:bg-slate-50'}`}
            >
              <td className="py-3 px-4 font-medium text-slate-800">{product.name}</td>
              <td
                className={`py-3 px-4 text-right font-bold ${isCritical ? 'text-red-600' : 'text-slate-700'}`}
              >
                {product.quantity}
              </td>
              <td className="py-3 px-4 text-right text-slate-600">{product.minimum_quantity}</td>
              <td className="py-3 px-4 text-right">
                <span className="inline-flex items-center rounded-full border border-red-200 bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-700">
                  Stock bajo
                </span>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export default LowStockTable
