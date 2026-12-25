import { EMPTY, HINT, SELECT, TABLE, TABLE_SCROLL, TD_NUMBER, TH, TH_NUMBER, TR } from './styles'
import { formatMoney, formatNumber, formatPercent, formatQuantity } from '../utils/format'
import { REPORT_TABLE_LIMIT } from '../hooks/useReports'

const PROCEDURE_METRIC_LABELS = {
  count: 'veces',
  revenue: 'ingresos',
  profit: 'ganancia',
  margin: 'margen'
}

// Nunca ordenar por cantidad porque mezclaria mL con unidades (PROCEDIMIENTOS_SPEC.md 8.5).
const SUPPLY_METRIC_LABELS = {
  cost: 'costo',
  procedures: 'número de procedimientos'
}

const PRODUCT_METRIC_LABELS = {
  quantity: 'cantidad vendida',
  revenue: 'ingresos',
  profit: 'ganancia',
  margin: 'margen'
}

const LIMITED_ROWS_TEXT = `Se muestran los primeros ${REPORT_TABLE_LIMIT}`

function safeMoney(value) {
  if (value === null || value === undefined) return '—'
  return formatMoney(value)
}

// salesService.getTopProducts devuelve margin: 0 cuando revenue es 0; en ambos casos
// se muestra «—» en vez de 0%.
function safeMargin(value, revenue) {
  if (value === null || value === undefined || revenue === 0) return '—'
  return formatPercent(value)
}

function ReportRankings({
  procedureMetric,
  onProcedureMetricChange,
  topProcedures,
  loadingProcedures,
  supplyMetric,
  onSupplyMetricChange,
  supplyUsage,
  loadingSupplies,
  productMetric,
  onProductMetricChange,
  topProducts,
  loadingProducts
}) {
  return (
    <div className="flex flex-col gap-8">
      {/* 5. Procedimientos más realizados */}
      <section aria-labelledby="procedimientos-mas-realizados" aria-busy={loadingProcedures}>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id="procedimientos-mas-realizados" className="text-lg font-semibold text-ink-900">
              Procedimientos más realizados
            </h3>
            <p className={HINT}>Ordenados por {PROCEDURE_METRIC_LABELS[procedureMetric]}</p>
          </div>
          <select
            aria-label="Orden de procedimientos más realizados"
            value={procedureMetric}
            onChange={(e) => onProcedureMetricChange(e.target.value)}
            className={`${SELECT} max-w-[280px]`}
          >
            {Object.entries(PROCEDURE_METRIC_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                Ordenar por {label}
              </option>
            ))}
          </select>
        </div>

        {topProcedures.length === 0 ? (
          <p className={EMPTY}>No hay procedimientos en el rango seleccionado.</p>
        ) : (
          <div className={TABLE_SCROLL}>
            <table className={TABLE}>
              <thead>
                <tr>
                  <th scope="col" className={TH}>
                    Procedimiento
                  </th>
                  <th scope="col" className={TH_NUMBER}>
                    Veces
                  </th>
                  <th scope="col" className={TH_NUMBER}>
                    Ingresos
                  </th>
                  <th scope="col" className={TH_NUMBER}>
                    Costo
                  </th>
                  <th scope="col" className={TH_NUMBER}>
                    Ganancia
                  </th>
                  <th scope="col" className={TH_NUMBER}>
                    Margen
                  </th>
                </tr>
              </thead>
              <tbody className={loadingProcedures ? 'opacity-60 transition-opacity' : undefined}>
                {topProcedures.map((item) => (
                  <tr key={item.name_key} className={TR}>
                    <th scope="row" className="py-2.5 pr-4 text-left font-semibold text-ink-900">
                      {item.name}
                      {item.courtesy_count > 0 && (
                        <span className="block text-xs font-normal text-ink-500">
                          {formatNumber(item.courtesy_count)}{' '}
                          {item.courtesy_count === 1 ? 'cortesía' : 'cortesías'}
                        </span>
                      )}
                    </th>
                    <td className={TD_NUMBER}>{formatNumber(item.count)}</td>
                    <td className={TD_NUMBER}>{safeMoney(item.revenue)}</td>
                    <td className={TD_NUMBER}>{safeMoney(item.cost)}</td>
                    <td
                      className={`py-2.5 pr-4 text-right font-semibold tabular-nums last:pr-0 ${
                        item.profit < 0 ? 'text-brick-600' : 'text-ink-900'
                      }`}
                    >
                      {safeMoney(item.profit)}
                    </td>
                    <td className={TD_NUMBER}>{safeMargin(item.margin, item.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {topProcedures.length >= REPORT_TABLE_LIMIT && (
          <p className={`mt-2 ${HINT}`}>{LIMITED_ROWS_TEXT}</p>
        )}
      </section>

      {/* 6. Insumos usados en procedimientos */}
      <section aria-labelledby="insumos-usados" aria-busy={loadingSupplies}>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id="insumos-usados" className="text-lg font-semibold text-ink-900">
              Insumos usados en procedimientos
            </h3>
            <p className={HINT}>Ordenados por {SUPPLY_METRIC_LABELS[supplyMetric]}</p>
          </div>
          <select
            aria-label="Orden de insumos usados"
            value={supplyMetric}
            onChange={(e) => onSupplyMetricChange(e.target.value)}
            className={`${SELECT} max-w-[300px]`}
          >
            {Object.entries(SUPPLY_METRIC_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                Ordenar por {label}
              </option>
            ))}
          </select>
        </div>

        {supplyUsage.length === 0 ? (
          <p className={EMPTY}>No se usaron insumos en el rango seleccionado.</p>
        ) : (
          <div className={TABLE_SCROLL}>
            <table className={TABLE}>
              <thead>
                <tr>
                  <th scope="col" className={TH}>
                    Insumo
                  </th>
                  <th scope="col" className={TH_NUMBER}>
                    Cantidad
                  </th>
                  <th scope="col" className={TH_NUMBER}>
                    Procedimientos
                  </th>
                  <th scope="col" className={TH_NUMBER}>
                    Costo
                  </th>
                </tr>
              </thead>
              <tbody className={loadingSupplies ? 'opacity-60 transition-opacity' : undefined}>
                {supplyUsage.map((item) => (
                  <tr key={item.product_id} className={TR}>
                    <th scope="row" className="py-2.5 pr-4 text-left font-semibold text-ink-900">
                      {item.product_name}
                      {Boolean(item.missing_cost) && (
                        <span className="block text-xs font-medium text-ochre-700">
                          Falta un costo
                        </span>
                      )}
                    </th>
                    <td className={TD_NUMBER}>
                      {formatQuantity(item.quantity_used, item.product_unit)}
                    </td>
                    <td className={TD_NUMBER}>{formatNumber(item.procedure_count)}</td>
                    <td className={TD_NUMBER}>{safeMoney(item.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {supplyUsage.length >= REPORT_TABLE_LIMIT && (
          <p className={`mt-2 ${HINT}`}>{LIMITED_ROWS_TEXT}</p>
        )}
      </section>

      {/* 7. Productos vendidos */}
      <section aria-labelledby="productos-vendidos" aria-busy={loadingProducts}>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 id="productos-vendidos" className="text-lg font-semibold text-ink-900">
              Productos vendidos
            </h3>
            <p className={HINT}>Ordenados por {PRODUCT_METRIC_LABELS[productMetric]}</p>
          </div>
          <select
            aria-label="Orden de los productos"
            value={productMetric}
            onChange={(e) => onProductMetricChange(e.target.value)}
            className={`${SELECT} max-w-[280px]`}
          >
            {Object.entries(PRODUCT_METRIC_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                Ordenar por {label}
              </option>
            ))}
          </select>
        </div>

        {topProducts.length === 0 ? (
          <p className={EMPTY}>No hay ventas en el rango seleccionado.</p>
        ) : (
          <div className={TABLE_SCROLL}>
            <table className={TABLE}>
              <thead>
                <tr>
                  <th scope="col" className={TH}>
                    Producto
                  </th>
                  <th scope="col" className={TH_NUMBER}>
                    Cantidad
                  </th>
                  <th scope="col" className={TH_NUMBER}>
                    Ingresos
                  </th>
                  <th scope="col" className={TH_NUMBER}>
                    Ganancia
                  </th>
                  <th scope="col" className={TH_NUMBER}>
                    Margen
                  </th>
                </tr>
              </thead>
              <tbody className={loadingProducts ? 'opacity-60 transition-opacity' : undefined}>
                {topProducts.map((item) => (
                  <tr key={item.product_id} className={TR}>
                    <th scope="row" className="py-2.5 pr-4 text-left font-semibold text-ink-900">
                      {item.product_name}
                    </th>
                    <td className={TD_NUMBER}>
                      {formatQuantity(item.quantity_sold, item.product_unit)}
                    </td>
                    <td className={TD_NUMBER}>{safeMoney(item.revenue)}</td>
                    <td
                      className={`py-2.5 pr-4 text-right font-semibold tabular-nums last:pr-0 ${
                        item.profit < 0 ? 'text-brick-600' : 'text-ink-900'
                      }`}
                    >
                      {safeMoney(item.profit)}
                    </td>
                    <td className={TD_NUMBER}>{safeMargin(item.margin, item.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {topProducts.length >= REPORT_TABLE_LIMIT && (
          <p className={`mt-2 ${HINT}`}>{LIMITED_ROWS_TEXT}</p>
        )}
      </section>
    </div>
  )
}

export default ReportRankings
