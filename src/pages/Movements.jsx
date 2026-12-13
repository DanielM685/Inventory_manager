import { useProducts } from '../hooks/useProducts'
import { useMovements } from '../hooks/useMovements'
import MovementForm from '../components/MovementForm'
import MovementHistoryTable from '../components/MovementHistoryTable'
import Alert from '../components/Alert'

function Movements() {
  const { products, refresh: refreshProducts } = useProducts()
  const { movements, loading, submitting, error, successMessage, registerEntry, registerExit } =
    useMovements()

  async function handleEntry(productId, quantity) {
    const success = await registerEntry(productId, quantity)
    if (success) await refreshProducts()
    return success
  }

  async function handleExit(productId, quantity) {
    const success = await registerExit(productId, quantity)
    if (success) await refreshProducts()
    return success
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold text-slate-800">Movimientos</h1>

      {error && <Alert type="error">{error}</Alert>}
      {successMessage && <Alert type="success">{successMessage}</Alert>}

      {products.length === 0 ? (
        <p className="text-sm text-slate-500">
          No hay productos registrados todavía. Crea uno en la pantalla de Productos antes de
          registrar movimientos.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <MovementForm
            title="Registrar entrada"
            actionLabel="Guardar entrada"
            savingLabel="Guardando entrada..."
            products={products}
            submitting={submitting}
            onSubmit={handleEntry}
          />
          <MovementForm
            title="Registrar salida"
            actionLabel="Guardar salida"
            savingLabel="Guardando salida..."
            products={products}
            submitting={submitting}
            onSubmit={handleExit}
          />
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-2 text-lg font-semibold text-slate-800">Historial de movimientos</h2>
        {loading ? (
          <p className="text-sm text-slate-500">Cargando historial...</p>
        ) : (
          <MovementHistoryTable movements={movements} />
        )}
      </div>
    </div>
  )
}

export default Movements
