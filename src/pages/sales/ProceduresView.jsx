import { useState } from 'react'
import { useProducts } from '../../hooks/useProducts'
import { useProcedureTemplates } from '../../hooks/useProcedureTemplates'
import { useProcedures } from '../../hooks/useProcedures'
import ProcedureForm from '../../components/ProcedureForm'
import ProcedureHistoryTable from '../../components/ProcedureHistoryTable'
import ConfirmDialog from '../../components/ConfirmDialog'
import ListSkeleton from '../../components/ListSkeleton'
import Pagination from '../../components/Pagination'
import Alert from '../../components/Alert'
import { HINT, SECTION_TITLE } from '../../components/styles'
import { formatIsoDate, formatMoney, formatNumber } from '../../utils/format'

function ProceduresView() {
  const { products, error: productsError, refresh: refreshProducts } = useProducts()
  const { templates, error: templatesError, refresh: refreshTemplates } = useProcedureTemplates()
  const {
    procedures,
    total,
    page,
    pageSize,
    totalPages,
    goToPage,
    loading,
    submitting,
    error,
    successMessage,
    createProcedure,
    cancelProcedure,
    itemsByProcedure,
    loadingItemsFor,
    loadProcedureItems
  } = useProcedures({ onTemplateCreated: refreshTemplates })
  const [cancelingProcedure, setCancelingProcedure] = useState(null)

  async function handleCreateProcedure(payload) {
    const success = await createProcedure(payload)
    if (success) await refreshProducts()
    return success
  }

  async function handleCancel() {
    const procedure = cancelingProcedure
    setCancelingProcedure(null)

    const success = await cancelProcedure(procedure.id)
    if (success) await refreshProducts()
  }

  return (
    <>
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
      {productsError && (
        <Alert type="error">No se pudieron cargar los productos: {productsError}</Alert>
      )}
      {templatesError && (
        <Alert type="warning">
          No se pudieron cargar los procedimientos frecuentes: {templatesError}
        </Alert>
      )}

      <ProcedureForm
        products={products}
        templates={templates}
        submitting={submitting}
        onSubmit={handleCreateProcedure}
      />

      <section aria-labelledby="historial-procedimientos">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-8">
          <h2 id="historial-procedimientos" className={SECTION_TITLE}>
            Historial de procedimientos
          </h2>
          <p className={`tabular-nums ${HINT}`}>
            {loading
              ? 'Cargando...'
              : `${formatNumber(total)} ${total === 1 ? 'procedimiento' : 'procedimientos'}`}
          </p>
        </div>
        {loading && procedures.length === 0 ? (
          <ListSkeleton rows={6} label="Cargando procedimientos..." />
        ) : error && procedures.length === 0 ? (
          <p className={HINT}>No se pudo cargar esta información.</p>
        ) : (
          <div aria-busy={loading} className={loading ? 'opacity-60' : ''}>
            <ProcedureHistoryTable
              procedures={procedures}
              disabled={submitting || loading}
              itemsByProcedure={itemsByProcedure}
              loadingItemsFor={loadingItemsFor}
              onToggleDetail={loadProcedureItems}
              onCancel={setCancelingProcedure}
            />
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

      {cancelingProcedure && (
        <ConfirmDialog
          danger
          title={`¿Anular "${cancelingProcedure.name}" del ${formatIsoDate(cancelingProcedure.procedure_date)} por ${formatMoney(cancelingProcedure.price)}?`}
          confirmLabel="Anular procedimiento"
          cancelLabel="Conservar procedimiento"
          onConfirm={handleCancel}
          onCancel={() => setCancelingProcedure(null)}
        >
          Los insumos volverán al inventario.
        </ConfirmDialog>
      )}
    </>
  )
}

export default ProceduresView
