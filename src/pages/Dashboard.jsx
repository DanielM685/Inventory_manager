import { useDashboard } from '../hooks/useDashboard'
import ContinuousLine from '../components/ContinuousLine'
import LowStockTable from '../components/LowStockTable'
import MovementHistoryTable from '../components/MovementHistoryTable'
import Alert from '../components/Alert'

function formatNumber(value) {
  return value.toLocaleString('es-CO')
}

function formatMoney(amount) {
  const sign = amount < 0 ? '−' : ''
  return `${sign}$${formatNumber(Math.abs(amount))}`
}

function Figure({ label, value, lead = false, alert = false }) {
  return (
    <div>
      <dt className={`text-ink-500 ${lead ? 'text-sm min-[1200px]:text-[15px]' : 'text-sm'}`}>
        {label}
      </dt>
      <dd
        className={`whitespace-nowrap font-semibold tabular-nums ${alert ? 'text-brick-600' : 'text-ink-900'} ${
          lead
            ? 'text-[38px] leading-[1.1] tracking-[-0.02em] min-[1200px]:text-[54px]'
            : 'text-[22px] leading-[1.45] min-[1200px]:text-[26px]'
        }`}
      >
        {value}
      </dd>
    </div>
  )
}

function ListSkeleton({ rows }) {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-7 rounded bg-ink-100" />
      ))}
    </div>
  )
}

const NOT_LOADED = <p className="text-[15px] text-ink-500">No se pudo cargar esta información.</p>

function Dashboard() {
  const { summary, lowStockProducts, recentMovements, loading, error, refresh } = useDashboard()
  const hasProducts = summary.totalProducts > 0

  // Si el resumen no llego, el hook conserva los ceros iniciales: se muestra un
  // guion para no presentar un $0 falso.
  const summaryMissing = Boolean(error) && Object.values(summary).every((value) => value === 0)
  const show = (format, value) => (loading || summaryMissing ? '—' : format(value))
  const isEmpty = !loading && !error && !hasProducts

  const figures = 'flex flex-wrap items-end gap-x-6 gap-y-1 min-[1200px]:gap-x-8'

  return (
    <div aria-busy={loading}>
      <section aria-label="Resumen" className="relative overflow-hidden">
        <ContinuousLine complete={!loading && !summaryMissing} />
        <div className="relative mx-auto w-full max-w-[1440px] px-8 pb-6 pt-5 min-[1200px]:px-14 min-[1200px]:pb-9 min-[1200px]:pt-9">
          <h1 className="text-2xl font-semibold min-[1200px]:text-[28px]">Dashboard</h1>
          <dl className="mt-6 grid grid-cols-[1fr_1fr] items-end gap-x-[230px] min-[1200px]:mt-16 min-[1200px]:gap-x-[340px]">
            <div className={figures}>
              <Figure lead label="Ingreso de hoy" value={show(formatMoney, summary.todayRevenue)} />
              <Figure
                label="Ganancia total"
                value={show(formatMoney, summary.totalProfit)}
                alert={summary.totalProfit < 0}
              />
            </div>
            <div className={figures}>
              <Figure
                lead
                label="Productos con stock bajo"
                value={show(formatNumber, summary.lowStockCount)}
              />
              <Figure
                label="Productos registrados"
                value={show(formatNumber, summary.totalProducts)}
              />
            </div>
          </dl>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1440px] px-8 pb-14 pt-8 min-[1200px]:px-14 min-[1200px]:pt-10">
        {loading && (
          <p role="status" className="sr-only">
            Cargando dashboard...
          </p>
        )}

        {error && (
          <div className="mb-8 flex flex-wrap items-center gap-4">
            <div className="min-w-0 flex-1">
              <Alert type="error">{error}</Alert>
            </div>
            <button
              type="button"
              onClick={refresh}
              className="rounded-lg bg-brown-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brown-700"
            >
              Reintentar
            </button>
          </div>
        )}

        {isEmpty ? (
          <Alert type="info">
            Aún no hay productos registrados. Ve a la pestaña &quot;Productos&quot; para crear el
            primero.
          </Alert>
        ) : (
          <div className="grid gap-x-12 gap-y-10 min-[860px]:grid-cols-[5fr_7fr] min-[1200px]:gap-x-16">
            <section aria-labelledby="stock-bajo">
              <h2 id="stock-bajo" className="mb-4 text-xl font-semibold">
                Productos con stock bajo
              </h2>
              {loading ? (
                <ListSkeleton rows={5} />
              ) : error && lowStockProducts.length === 0 ? (
                NOT_LOADED
              ) : (
                <LowStockTable products={lowStockProducts} />
              )}
            </section>

            <section aria-labelledby="ultimos-movimientos">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
                <h2 id="ultimos-movimientos" className="text-xl font-semibold">
                  Últimos movimientos
                </h2>
                {!loading && !summaryMissing && (
                  <p className="text-sm tabular-nums text-ink-500">
                    {formatNumber(summary.recentMovementsCount)} en los últimos 7 días
                  </p>
                )}
              </div>
              {loading ? (
                <ListSkeleton rows={5} />
              ) : error && recentMovements.length === 0 ? (
                NOT_LOADED
              ) : (
                <MovementHistoryTable movements={recentMovements} />
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  )
}

export default Dashboard
