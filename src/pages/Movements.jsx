import { useProducts } from '../hooks/useProducts'
import { useMovements } from '../hooks/useMovements'
import MovementForm from '../components/MovementForm'
import MovementHistoryTable from '../components/MovementHistoryTable'
import ListSkeleton from '../components/ListSkeleton'
import PageHeader from '../components/PageHeader'
import Pagination from '../components/Pagination'
import Alert from '../components/Alert'
import { EMPTY, HINT, PAGE, PANEL, SECTION_TITLE } from '../components/styles'
import { formatNumber } from '../utils/format'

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
    <div className={PAGE}>
      <PageHeader
        title="Movimientos"
        description="Registra entradas y salidas de inventario y consulta el historial reciente."
      />

      {error && (
        <Alert type="error" scrollOnShow>
          {error}
        </Alert>
      )}
      {successMessage && (
        <Alert type="success" scrollOnShow>
          {successMessage}
        </Alert>
      )}

      <section aria-labelledby="registro-movimientos">
        <h2 id="registro-movimientos" className={SECTION_TITLE}>
          Registrar movimiento
        </h2>
        <p className={`mb-4 mt-0.5 ${HINT}`}>
          Elige si el producto entra al inventario o sale de él.
        </p>

        {productsError ? (
          <Alert type="error">{productsError}</Alert>
        ) : productsLoading && products.length === 0 ? (
          <ListSkeleton rows={3} label="Cargando productos..." />
        ) : products.length === 0 ? (
          <p className={`${PANEL} ${EMPTY}`}>
            No hay productos registrados todavía. Crea uno en la pestaña &quot;Productos&quot; antes
            de registrar movimientos.
          </p>
        ) : (
          <div className="grid gap-5 min-[860px]:grid-cols-2 min-[1200px]:gap-6">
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

      <section aria-labelledby="historial-movimientos">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-8">
          <h2 id="historial-movimientos" className={SECTION_TITLE}>
            Historial de movimientos
          </h2>
          <p className={`tabular-nums ${HINT}`}>
            {loading
              ? 'Cargando...'
              : `${formatNumber(total)} ${total === 1 ? 'movimiento' : 'movimientos'}`}
          </p>
        </div>
        {loading && movements.length === 0 ? (
          <ListSkeleton rows={6} label="Cargando historial..." />
        ) : error && movements.length === 0 ? (
          <p className={HINT}>No se pudo cargar esta información.</p>
        ) : (
          <div aria-busy={loading} className={loading ? 'opacity-60' : ''}>
            <MovementHistoryTable movements={movements} />
          </div>
        )}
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
