import { useProducts } from '../hooks/useProducts'
import { useMovements } from '../hooks/useMovements'
import MovementForm from '../components/MovementForm'
import MovementHistoryTable from '../components/MovementHistoryTable'
import Pagination from '../components/Pagination'
import Alert from '../components/Alert'

function Movements() {
  const {
    products,
    loading: productsLoading,
    error: productsError,
    refresh: refreshProducts
  } = useProducts()
  const {
    movements,
    total,
    page,
    pageSize,
    totalPages,
    goToPage,
    loading,
    submitting,
    error,
    successMessage,
    registerEntry,
    registerExit
  } = useMovements()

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
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-8">
      <header className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Movimientos</h1>
        <p className="mt-1 text-sm text-slate-500">
          Registra entradas y salidas de inventario y consulta el historial reciente.
        </p>
      </header>

      {(error || successMessage) && (
        <div className="flex flex-col gap-3">
          {error && <Alert type="error">{error}</Alert>}
          {successMessage && <Alert type="success">{successMessage}</Alert>}
        </div>
      )}

      <section aria-labelledby="registro-movimientos">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 id="registro-movimientos" className="text-lg font-semibold text-slate-900">
              Registrar movimiento
            </h2>
            <p className="text-sm text-slate-500">
              Elige si el producto entra al inventario o sale de él.
            </p>
          </div>
        </div>

        {productsError ? (
          <Alert type="error">{productsError}</Alert>
        ) : productsLoading && products.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
            Cargando productos...
          </p>
        ) : products.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
            No hay productos registrados todavía. Crea uno en la pestaña &quot;Productos&quot; antes
            de registrar movimientos.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <MovementForm
              title="Registrar entrada"
              actionLabel="Guardar entrada"
              savingLabel="Guardando entrada..."
              products={products}
              submitting={submitting}
              onSubmit={handleEntry}
              variant="entry"
            />
            <MovementForm
              title="Registrar salida"
              actionLabel="Guardar salida"
              savingLabel="Guardando salida..."
              products={products}
              submitting={submitting}
              onSubmit={handleExit}
              variant="exit"
            />
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Historial de movimientos</h2>
            <p className="text-sm text-slate-500">
              Entradas y salidas registradas, con su fecha y cantidad.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            {loading ? 'Cargando...' : `${total} ${total === 1 ? 'movimiento' : 'movimientos'}`}
          </span>
        </div>
        <div className="p-4">
          {loading ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
              Cargando historial...
            </p>
          ) : (
            <MovementHistoryTable movements={movements} />
          )}
        </div>
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          pageSize={pageSize}
          onPageChange={goToPage}
          disabled={loading}
        />
      </section>
    </div>
  )
}

export default Movements
