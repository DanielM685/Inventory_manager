import Alert from './Alert'
import { HINT, TABLE, TABLE_SCROLL, TD_NUMBER, TH, TH_NUMBER, TR } from './styles'
import { formatMoney, formatNumber, formatPercent } from '../utils/format'

function safeMoney(value) {
  if (value === null || value === undefined) return '—'
  return formatMoney(value)
}

function safeMargin(value, revenue) {
  if (value === null || value === undefined || revenue === 0) return '—'
  return formatPercent(value)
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
        {hint && <span className={`block tabular-nums ${HINT}`}>{hint}</span>}
      </dd>
    </div>
  )
}

function MissingCostAlert({ proceduresCount, salesCount }) {
  const parts = []

  if (proceduresCount > 0) {
    parts.push(
      `${formatNumber(proceduresCount)} ${proceduresCount === 1 ? 'procedimiento' : 'procedimientos'}`
    )
  }
  if (salesCount > 0) {
    parts.push(`${formatNumber(salesCount)} ${salesCount === 1 ? 'venta' : 'ventas'}`)
  }

  if (parts.length === 0) return null

  return (
    <Alert type="warning">
      <p>
        Hay <strong>{parts.join(' y ')}</strong> con algún costo faltante: la ganancia se ve más
        alta de lo real.
      </p>
    </Alert>
  )
}

function ReportSummary({ summary }) {
  const { procedures, sales, total } = summary
  const totalMargin = safeMargin(total.margin, total.revenue)
  const isTotalLoss = total.profit < 0
  const hasMissingCosts = procedures.missing_cost_count > 0 || sales.missing_cost_count > 0

  return (
    <div className="flex flex-col gap-8">
      {/* 1. Resumen del periodo */}
      <section aria-labelledby="resumen-periodo">
        <h3 id="resumen-periodo" className="mb-3 text-lg font-semibold text-ink-900">
          Resumen del periodo
        </h3>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-5 min-[760px]:grid-cols-4">
          <Figure
            label="Ingresos totales"
            value={safeMoney(total.revenue)}
            hint="procedimientos y ventas"
          />
          <Figure
            label="Costo total"
            value={safeMoney(total.cost)}
            hint="insumos y productos vendidos"
          />
          <Figure
            label="Ganancia total"
            value={safeMoney(total.profit)}
            hint="No incluye honorarios ni otros gastos."
            loss={isTotalLoss}
          />
          <Figure label="Margen" value={totalMargin} hint="sobre ingresos totales" />
        </dl>
      </section>

      {/* 2. Desglose */}
      <section aria-labelledby="desglose-periodo">
        <h3 id="desglose-periodo" className="mb-3 text-lg font-semibold text-ink-900">
          Desglose
        </h3>
        <div className={TABLE_SCROLL}>
          <table className={TABLE}>
            <thead>
              <tr>
                <th scope="col" className={TH}>
                  Concepto
                </th>
                <th scope="col" className={TH_NUMBER}>
                  Registros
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
              </tr>
            </thead>
            <tbody>
              <tr className={TR}>
                <th scope="row" className="py-2.5 pr-4 text-left font-medium text-ink-900">
                  Procedimientos
                </th>
                <td className={TD_NUMBER}>{formatNumber(procedures.count)}</td>
                <td className={TD_NUMBER}>{safeMoney(procedures.revenue)}</td>
                <td className={TD_NUMBER}>{safeMoney(procedures.cost)}</td>
                <td
                  className={`py-2.5 pr-4 text-right font-semibold tabular-nums last:pr-0 ${
                    procedures.profit < 0 ? 'text-brick-600' : 'text-ink-900'
                  }`}
                >
                  {safeMoney(procedures.profit)}
                </td>
              </tr>
              <tr className={TR}>
                <th scope="row" className="py-2.5 pr-4 text-left font-medium text-ink-900">
                  Venta de productos
                </th>
                <td className={TD_NUMBER}>{formatNumber(sales.count)}</td>
                <td className={TD_NUMBER}>{safeMoney(sales.revenue)}</td>
                <td className={TD_NUMBER}>{safeMoney(sales.cost)}</td>
                <td
                  className={`py-2.5 pr-4 text-right font-semibold tabular-nums last:pr-0 ${
                    sales.profit < 0 ? 'text-brick-600' : 'text-ink-900'
                  }`}
                >
                  {safeMoney(sales.profit)}
                </td>
              </tr>
              <tr className="border-t-2 border-ink-300 align-baseline">
                <th scope="row" className="py-2.5 pr-4 text-left font-semibold text-ink-900">
                  Total
                </th>
                <td className={`${TD_NUMBER} font-semibold text-ink-900`}>
                  {formatNumber(procedures.count + sales.count)}
                </td>
                <td className={`${TD_NUMBER} font-semibold text-ink-900`}>
                  {safeMoney(total.revenue)}
                </td>
                <td className={`${TD_NUMBER} font-semibold text-ink-900`}>
                  {safeMoney(total.cost)}
                </td>
                <td
                  className={`py-2.5 pr-4 text-right font-semibold tabular-nums last:pr-0 ${
                    isTotalLoss ? 'text-brick-600' : 'text-ink-900'
                  }`}
                >
                  {safeMoney(total.profit)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Procedimientos */}
      <section aria-labelledby="resumen-procedimientos">
        <h3 id="resumen-procedimientos" className="mb-3 text-lg font-semibold text-ink-900">
          Procedimientos
        </h3>
        <dl className="grid grid-cols-1 gap-x-8 gap-y-5 min-[640px]:grid-cols-3">
          <Figure label="Realizados" value={formatNumber(procedures.count)} hint="en el periodo" />
          <Figure
            label="Ticket promedio"
            value={safeMoney(procedures.average_ticket)}
            hint="Incluye cortesías"
          />
          <Figure
            label="Cortesías"
            value={`${formatNumber(procedures.courtesy_count)} · costo ${safeMoney(procedures.courtesy_cost)}`}
            hint="precio $0"
          />
        </dl>
      </section>

      {/* 4. Aviso de costos faltantes */}
      {hasMissingCosts && (
        <MissingCostAlert
          proceduresCount={procedures.missing_cost_count}
          salesCount={sales.missing_cost_count}
        />
      )}
    </div>
  )
}

export default ReportSummary
