function formatDate(isoString) {
  return new Date(isoString).toLocaleString('es-CO')
}

function MovementHistoryTable({ movements }) {
  if (movements.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
        No hay movimientos registrados.
      </p>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <th className="py-3 pr-4 font-medium">Producto</th>
            <th className="py-3 pr-4 font-medium">Tipo</th>
            <th className="py-3 pr-4 text-right font-medium">Cantidad</th>
            <th className="py-3 pl-4 font-medium">Fecha</th>
          </tr>
        </thead>
        <tbody>
          {movements.map((movement) => {
            const isEntry = movement.type === 'ENTRY'
            return (
              <tr
                key={movement.id}
                className="border-b border-slate-100 transition-colors hover:bg-slate-50"
              >
                <td className="py-3 pr-4 font-medium text-slate-800">{movement.product_name}</td>
                <td className="py-3 pr-4">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                      isEntry
                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                        : 'bg-rose-50 text-rose-700 ring-rose-200'
                    }`}
                    aria-label={isEntry ? 'Movimiento de entrada' : 'Movimiento de salida'}
                  >
                    <span aria-hidden="true" className="text-sm leading-none">
                      {isEntry ? '↑' : '↓'}
                    </span>
                    {isEntry ? 'Entrada' : 'Salida'}
                  </span>
                </td>
                <td className="py-3 pr-4 text-right tabular-nums">
                  <span
                    className={`font-semibold ${isEntry ? 'text-emerald-700' : 'text-rose-700'}`}
                  >
                    {isEntry ? '+' : '−'}
                    {movement.quantity}
                  </span>
                </td>
                <td className="whitespace-nowrap py-3 pl-4 text-slate-500">
                  {formatDate(movement.created_at)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default MovementHistoryTable
