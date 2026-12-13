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
        <tr className="border-b border-slate-200 text-left text-slate-500">
          <th className="py-2 pr-4">Nombre</th>
          <th className="py-2 pr-4">Cantidad actual</th>
          <th className="py-2 pr-4">Cantidad mínima</th>
        </tr>
      </thead>
      <tbody>
        {products.map((product) => (
          <tr key={product.id} className="border-b border-slate-100">
            <td className="py-2 pr-4 font-medium text-slate-800">{product.name}</td>
            <td className="py-2 pr-4 font-semibold text-red-600">{product.quantity}</td>
            <td className="py-2 pr-4 text-slate-600">{product.minimum_quantity}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default LowStockTable
