import ListSkeleton from './ListSkeleton'
import {
  EMPTY,
  FIELD,
  HINT,
  LABEL,
  SELECT,
  TABLE,
  TD,
  TD_NUMBER,
  TH,
  TH_NUMBER,
  TR
} from './styles'
import { formatMoney, formatNumber, formatPercent } from '../utils/format'

function getMargin(summary) {
  if (!summary || !summary.revenue) return 0
  return summary.profit / summary.revenue
}

const METRIC_LABELS = {
  quantity: 'cantidad vendida',
  revenue: 'ingresos',
  profit: 'ganancia',
  margin: 'margen'
}

function Figure({ label, value, hint, loss = false }) {
  return (
    <div>
      <dt className={HINT}>{label}</dt>
      <dd>
        <span
          className={`block text-[26px] font-semibold leading-[1.35] tabular-nums min-[1200px]:text-[32px] ${loss ? 'text-brick-600' : 'text-ink-900'}`}
        >
          {value}
        </span>
        <span className={`tabular-nums ${HINT}`}>{hint}</span>
      </dd>
    </div>
  )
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
  const margin = getMargin(summary)
  const isLoss = (summary?.profit ?? 0) < 0

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end gap-4">
        <label className={`${LABEL} w-44`}>
          Desde
          <input
            type="date"
            value={from}
            onChange={(e) => onFromChange(e.target.value)}
            className={FIELD}
          />
        </label>
        <label className={`${LABEL} w-44`}>
          Hasta
          <input
            type="date"
            value={to}
            onChange={(e) => onToChange(e.target.value)}
            className={FIELD}
          />
        </label>
        <p className={`pb-2.5 ${HINT}`}>Deja los campos vacíos para ver todo el historial.</p>
      </div>

      {loading ? (
        <ListSkeleton rows={6} label="Cargando reportes..." />
      ) : (
        <>
          <section aria-labelledby="resumen-periodo">
            <h3 id="resumen-periodo" className="mb-3 text-lg font-semibold text-ink-900">
              Resumen del periodo
            </h3>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-5 min-[760px]:grid-cols-4">
              <Figure label="Ventas" value={formatNumber(summary.sales_count)} hint="registradas" />
              <Figure label="Ingresos" value={formatMoney(summary.revenue)} hint="total vendido" />
              <Figure
                label="Costo total"
                value={formatMoney(summary.cost)}
                hint="costo de productos"
              />
              <Figure
                label="Ganancia"
                value={formatMoney(summary.profit)}
                hint={`${formatPercent(margin)} de margen`}
                loss={isLoss}
              />
            </dl>
          </section>

          <section aria-labelledby="productos-vendidos">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 id="productos-vendidos" className="text-lg font-semibold text-ink-900">
                  Productos
                </h3>
                <p className={HINT}>Ordenados por {METRIC_LABELS[metric]}</p>
              </div>
              <select
                aria-label="Orden de los productos"
                value={metric}
                onChange={(e) => onMetricChange(e.target.value)}
                className={`${SELECT} max-w-[280px]`}
              >
                {Object.entries(METRIC_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    Ordenar por {label}
                  </option>
                ))}
              </select>
            </div>

            {topProducts.length === 0 ? (
              <p className={EMPTY}>No hay ventas en el rango seleccionado.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className={TABLE}>
                  <thead>
                    <tr>
                      <th className={TH}>Producto</th>
                      <th className={TH_NUMBER}>Cantidad</th>
                      <th className={TH_NUMBER}>Ingresos</th>
                      <th className={TH_NUMBER}>Ganancia</th>
                      <th className={TH_NUMBER}>Margen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topProducts.map((item) => (
                      <tr key={item.product_id} className={TR}>
                        <td className={`${TD} font-semibold text-ink-900`}>{item.product_name}</td>
                        <td className={TD_NUMBER}>{formatNumber(item.quantity_sold)}</td>
                        <td className={TD_NUMBER}>{formatMoney(item.revenue)}</td>
                        <td
                          className={`py-2.5 pr-4 text-right font-semibold tabular-nums ${
                            item.profit < 0 ? 'text-brick-600' : 'text-ink-900'
                          }`}
                        >
                          {formatMoney(item.profit)}
                        </td>
                        <td className={TD_NUMBER}>{formatPercent(item.margin)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export default SalesReports
