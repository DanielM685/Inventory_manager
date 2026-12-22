import { useDashboard } from '../hooks/useDashboard'
import LowStockTable from '../components/LowStockTable'
import MovementHistoryTable from '../components/MovementHistoryTable'
import Alert from '../components/Alert'

function formatMoney(amount) {
  return amount.toLocaleString('es-CO')
}

const ICONS = {
  box: (
    <svg
      className="w-5 h-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="9" y1="21" x2="9" y2="3" />
    </svg>
  ),
  alert: (
    <svg
      className="w-5 h-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
    >
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  clock: (
    <svg
      className="w-5 h-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  dollar: (
    <svg
      className="w-5 h-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
    >
      <line x1="12" y1="1" x2="12" y2="23" />
      <path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" />
    </svg>
  ),
  trendingUp: (
    <svg
      className="w-5 h-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
    >
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  )
}

const CARD_CONFIG = {
  'Productos registrados': {
    icon: 'box',
    leftBorder: 'border-l-slate-500',
    iconColor: 'text-slate-500',
    iconBg: 'bg-slate-50',
    topBorder: 'border-t-4 border-t-slate-800'
  },
  'Productos con stock bajo': {
    icon: 'alert',
    leftBorder: 'border-l-emerald-500',
    iconColor: 'text-emerald-500',
    iconBg: 'bg-emerald-50',
    topBorder: 'border-t-4 border-t-emerald-400'
  },
  'Movimientos (últimos 7 días)': {
    icon: 'clock',
    leftBorder: 'border-l-indigo-500',
    iconColor: 'text-indigo-500',
    iconBg: 'bg-indigo-50',
    topBorder: 'border-t-4 border-t-indigo-600'
  },
  'Ingreso de hoy': {
    icon: 'dollar',
    leftBorder: 'border-l-emerald-500',
    iconColor: 'text-emerald-600',
    iconBg: 'bg-emerald-50',
    topBorder: 'border-t-4 border-t-emerald-600'
  },
  'Ganancia total': {
    icon: 'trendingUp',
    leftBorder: 'border-l-emerald-500',
    iconColor: 'text-emerald-600',
    iconBg: 'bg-emerald-50',
    topBorder: 'border-t-4 border-t-emerald-600'
  }
}

function SummaryCard({ label, value, warning }) {
  const card = CARD_CONFIG[label]
  const isWarning = label === 'Productos con stock bajo' && warning

  return (
    <div
      className={`rounded-xl border border-slate-200 ${isWarning ? 'border-t-4 border-t-red-400 border-l-red-500' : `${card.topBorder} ${card.leftBorder}`} bg-white p-5 shadow-sm group hover:shadow-md transition-shadow duration-200`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className={`mt-1 text-3xl font-bold ${isWarning ? 'text-red-600' : 'text-slate-900'}`}>
            {value}
          </p>
        </div>
        <div className={`rounded-lg p-2 ${isWarning ? 'bg-red-50' : card.iconBg}`}>
          <span className={isWarning ? 'text-red-500' : card.iconColor}>{ICONS[card.icon]}</span>
        </div>
      </div>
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <SummaryCard label="Productos registrados" value={summary.totalProducts} />
            <SummaryCard
              label="Productos con stock bajo"
              value={summary.lowStockCount}
              warning={summary.lowStockCount > 0}
            />
            <SummaryCard
              label="Movimientos (últimos 7 días)"
              value={summary.recentMovementsCount}
            />
            <SummaryCard label="Ingreso de hoy" value={`$${formatMoney(summary.todayRevenue)}`} />
            <SummaryCard label="Ganancia total" value={`$${formatMoney(summary.totalProfit)}`} />
          </div>

          {!hasProducts && (
            <Alert type="success">
              Aún no hay productos registrados. Ve a la pestaña &quot;Productos&quot; para crear el
              primero.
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
