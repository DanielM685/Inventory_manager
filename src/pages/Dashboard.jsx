import { useDashboard } from '../hooks/useDashboard'
import LowStockTable from '../components/LowStockTable'
import MovementHistoryTable from '../components/MovementHistoryTable'
import Alert from '../components/Alert'

function formatMoney(amount) {
  return amount.toLocaleString('es-CO')
}

function SummaryCard({ label, value, warning }) {
  return (
    <div
      className={`rounded-lg border border-slate-200 border-t-4 bg-white p-4 shadow-sm ${
        warning ? 'border-t-red-400' : 'border-t-slate-800'
      }`}
    >
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`text-3xl font-semibold ${warning ? 'text-red-600' : 'text-slate-800'}`}>
        {value}
      </p>
    </div>
  )
}

function Dashboard() {
  const { summary, lowStockProducts, recentMovements, loading, error } = useDashboard()
  const hasProducts = summary.totalProducts > 0

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold text-slate-800">Dashboard</h1>

      {error && <Alert type="error">{error}</Alert>}

      {loading ? (
        <p className="text-sm text-slate-500">Cargando dashboard...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SummaryCard label="Productos registrados" value={summary.totalProducts} />
            <SummaryCard
              label="Productos con stock bajo"
              value={summary.lowStockCount}
              warning={summary.lowStockCount > 0}
            />
            <SummaryCard label="Movimientos recientes" value={summary.recentMovementsCount} />
            <SummaryCard label="Ingreso de hoy" value={`$${formatMoney(summary.todayRevenue)}`} />
            <SummaryCard label="Ganancia total" value={`$${formatMoney(summary.totalProfit)}`} />
          </div>

          {!hasProducts && (
            <Alert type="success">
              Aún no hay productos registrados. Ve a la pestaña "Productos" para crear el primero.
            </Alert>
          )}

          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-2 text-lg font-semibold text-slate-800">Productos con stock bajo</h2>
            <LowStockTable products={lowStockProducts} />
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-2 text-lg font-semibold text-slate-800">Últimos movimientos</h2>
            <MovementHistoryTable movements={recentMovements} />
          </div>
        </>
      )}
    </div>
  )
}

export default Dashboard
