function formatMoney(amount) {
  return amount.toLocaleString('es-CO')
}

function formatPercent(ratio) {
  return `${(ratio * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`
}

const CARD_BASE = 'relative overflow-hidden rounded-xl border border-ink-200 bg-white p-4 shadow-sm'
const CARD_LABEL = 'text-xs font-medium text-ink-500'
const CARD_VALUE = 'mt-2 text-2xl font-semibold tabular-nums leading-tight'
const CARD_HINT = 'mt-1 truncate text-xs tabular-nums text-ink-500'

function getMargin(summary) {
  if (!summary || !summary.revenue) return 0
  return summary.profit / summary.revenue
}

function getAccent(tone) {
  return tone === 'loss' ? 'bg-brick-500' : 'bg-brown-500'
}

const METRIC_LABELS = {
  quantity: 'cantidad vendida',
  revenue: 'ingresos',
  profit: 'ganancia',
  margin: 'margen'
}

const NUMERIC_CELL = 'py-3 pl-4 text-right tabular-nums'
const NUMERIC_HEAD = 'py-2 pl-4 text-right font-medium'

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
  const margin = getMargin(summary)
  const isLoss = (summary?.profit ?? 0) < 0

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl border border-ink-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1">
            <span className={CARD_LABEL}>Desde</span>
            <input
              type="date"
              value={from}
              onChange={(e) => onFromChange(e.target.value)}
              className="rounded-md border border-ink-300 bg-white px-3 py-2 text-sm text-ink-700 shadow-sm outline-none transition focus:border-ink-400 focus:ring-2 focus:ring-ink-200"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={CARD_LABEL}>Hasta</span>
            <input
              type="date"
              value={to}
              onChange={(e) => onToChange(e.target.value)}
              className="rounded-md border border-ink-300 bg-white px-3 py-2 text-sm text-ink-700 shadow-sm outline-none transition focus:border-ink-400 focus:ring-2 focus:ring-ink-200"
            />
          </label>
          <p className="pb-2 text-xs text-ink-500">
            Deja los campos vacíos para ver todo el historial.
          </p>
        </div>
      </div>

      {loading ? (
        <p className="rounded-xl border border-dashed border-ink-200 bg-white px-4 py-6 text-center text-sm text-ink-500">
          Cargando reportes...
        </p>
      ) : (
        <div className="flex flex-col gap-6">
          <section>
            <h3 className="mb-3 text-xs font-semibold text-ink-500">Resumen del periodo</h3>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className={CARD_BASE}>
                <span className="absolute inset-x-0 top-0 h-1 bg-ink-300" aria-hidden="true" />
                <p className={CARD_LABEL}>Ventas</p>
                <p className={`${CARD_VALUE} text-ink-900`}>{summary.sales_count}</p>
                <p className={CARD_HINT}>registradas</p>
              </div>
              <div className={CARD_BASE}>
                <span className="absolute inset-x-0 top-0 h-1 bg-moss-500" aria-hidden="true" />
                <p className={CARD_LABEL}>Ingresos</p>
                <p className={`${CARD_VALUE} text-moss-700`}>${formatMoney(summary.revenue)}</p>
                <p className={CARD_HINT}>total vendido</p>
              </div>
              <div className={CARD_BASE}>
                <span className="absolute inset-x-0 top-0 h-1 bg-ochre-500" aria-hidden="true" />
                <p className={CARD_LABEL}>Costo total</p>
                <p className={`${CARD_VALUE} text-ochre-700`}>${formatMoney(summary.cost)}</p>
                <p className={CARD_HINT}>costo de productos</p>
              </div>
              <div className={CARD_BASE}>
                <span
                  className={`absolute inset-x-0 top-0 h-1 ${getAccent(isLoss && 'loss')}`}
                  aria-hidden="true"
                />
                <p className={CARD_LABEL}>Ganancia</p>
                <p className={`${CARD_VALUE} ${isLoss ? 'text-brick-700' : 'text-brown-700'}`}>
                  ${formatMoney(summary.profit)}
                </p>
                <p className={CARD_HINT}>{formatPercent(margin)} de margen</p>
              </div>
            </div>
          </section>

          <div className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-ink-800">Productos</h3>
                <p className="text-xs text-ink-500">Ordenados por {METRIC_LABELS[metric]}</p>
              </div>
              <select
                value={metric}
                onChange={(e) => onMetricChange(e.target.value)}
                className="rounded-md border border-ink-300 bg-white px-2 py-1.5 text-sm text-ink-700 shadow-sm outline-none transition focus:border-ink-400 focus:ring-2 focus:ring-ink-200"
              >
                {Object.entries(METRIC_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    Ordenar por {label}
                  </option>
                ))}
              </select>
            </div>

            {topProducts.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-ink-500">
                No hay ventas en el rango seleccionado.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-ink-200 bg-ink-50/60 text-left text-xs text-ink-500">
                      <th className="py-2 pl-4 pr-4 font-medium">Producto</th>
                      <th className={NUMERIC_HEAD}>Cantidad</th>
                      <th className={NUMERIC_HEAD}>Ingresos</th>
                      <th className={NUMERIC_HEAD}>Ganancia</th>
                      <th className={`${NUMERIC_HEAD} pr-4`}>Margen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topProducts.map((item) => (
                      <tr
                        key={item.product_id}
                        className="border-b border-ink-100 transition-colors last:border-0 hover:bg-ink-50"
                      >
                        <td className="py-3 pl-4 pr-4 font-medium text-ink-800">
                          {item.product_name}
                        </td>
                        <td className={`${NUMERIC_CELL} text-ink-600`}>{item.quantity_sold}</td>
                        <td className={`${NUMERIC_CELL} text-ink-600`}>
                          ${formatMoney(item.revenue)}
                        </td>
                        <td
                          className={`${NUMERIC_CELL} font-medium ${
                            item.profit < 0 ? 'text-brick-700' : 'text-ink-800'
                          }`}
                        >
                          ${formatMoney(item.profit)}
                        </td>
                        <td className={`${NUMERIC_CELL} pr-4 text-ink-600`}>
                          {formatPercent(item.margin)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default SalesReports
