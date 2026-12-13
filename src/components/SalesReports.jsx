function formatMoney(amount) {
  return amount.toLocaleString('es-CO')
}

function formatPercent(ratio) {
  return `${(ratio * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`
}

function SummaryCard({ label, value }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="text-2xl font-semibold text-slate-800">{value}</p>
    </div>
  )
}

const METRIC_LABELS = {
  quantity: 'cantidad vendida',
  revenue: 'ingresos',
  profit: 'ganancia',
  margin: 'margen'
}

function SalesReports({
  from,
  to,
  onFromChange,
  onToChange,
  metric,
  onMetricChange,
  summary,
  topProducts,
  loading
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm text-slate-600">
          Desde
          <input
            type="date"
            value={from}
            onChange={(e) => onFromChange(e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-600">
          Hasta
          <input
            type="date"
            value={to}
            onChange={(e) => onToChange(e.target.value)}
            className="rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        <p className="text-xs text-slate-400">Deja los campos vacíos para ver todo el historial.</p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Cargando reportes...</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <SummaryCard label="Ventas registradas" value={summary.sales_count} />
            <SummaryCard label="Ingresos" value={`$${formatMoney(summary.revenue)}`} />
            <SummaryCard label="Costo total" value={`$${formatMoney(summary.cost)}`} />
            <SummaryCard label="Ganancia" value={`$${formatMoney(summary.profit)}`} />
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-800">Productos</h3>
              <select
                value={metric}
                onChange={(e) => onMetricChange(e.target.value)}
                className="rounded border border-slate-300 px-2 py-1 text-sm"
              >
                {Object.entries(METRIC_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    Ordenar por {label}
                  </option>
                ))}
              </select>
            </div>

            {topProducts.length === 0 ? (
              <p className="text-sm text-slate-500">No hay ventas en el rango seleccionado.</p>
            ) : (
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2 pr-4">Producto</th>
                    <th className="py-2 pr-4">Cantidad</th>
                    <th className="py-2 pr-4">Ingresos</th>
                    <th className="py-2 pr-4">Ganancia</th>
                    <th className="py-2 pr-4">Margen</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.map((item) => (
                    <tr key={item.product_id} className="border-b border-slate-100">
                      <td className="py-2 pr-4 font-medium text-slate-800">{item.product_name}</td>
                      <td className="py-2 pr-4 text-slate-600">{item.quantity_sold}</td>
                      <td className="py-2 pr-4 text-slate-600">${formatMoney(item.revenue)}</td>
                      <td className="py-2 pr-4 text-slate-600">${formatMoney(item.profit)}</td>
                      <td className="py-2 pr-4 text-slate-600">{formatPercent(item.margin)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export default SalesReports
