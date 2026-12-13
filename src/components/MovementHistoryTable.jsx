function formatDate(isoString) {
  return new Date(isoString).toLocaleString()
}

function MovementHistoryTable({ movements }) {
  if (movements.length === 0) {
    return <p className="text-sm text-slate-500">No hay movimientos registrados.</p>
  }

  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-slate-200 text-left text-slate-500">
          <th className="py-2 pr-4">Producto</th>
          <th className="py-2 pr-4">Tipo</th>
          <th className="py-2 pr-4">Cantidad</th>
          <th className="py-2 pr-4">Fecha</th>
        </tr>
      </thead>
      <tbody>
        {movements.map((movement) => (
          <tr key={movement.id} className="border-b border-slate-100">
            <td className="py-2 pr-4 font-medium text-slate-800">{movement.product_name}</td>
            <td
              className={`py-2 pr-4 font-medium ${
                movement.type === 'ENTRY' ? 'text-emerald-600' : 'text-red-600'
              }`}
            >
              {movement.type === 'ENTRY' ? 'Entrada' : 'Salida'}
            </td>
            <td className="py-2 pr-4 text-slate-700">{movement.quantity}</td>
            <td className="py-2 pr-4 text-slate-500">{formatDate(movement.created_at)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default MovementHistoryTable
