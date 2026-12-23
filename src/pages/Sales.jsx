import { useState } from 'react'
import { useProducts } from '../hooks/useProducts'
import { useSales } from '../hooks/useSales'
import { useSalesReports } from '../hooks/useSalesReports'
import SaleForm from '../components/SaleForm'
import SalesHistoryTable from '../components/SalesHistoryTable'
import SalesReports from '../components/SalesReports'
import ConfirmDialog from '../components/ConfirmDialog'
import ListSkeleton from '../components/ListSkeleton'
import PageHeader from '../components/PageHeader'
import Pagination from '../components/Pagination'
import Alert from '../components/Alert'
import { EMPTY, HINT, PAGE, PANEL, SECTION_TITLE } from '../components/styles'
import { formatIsoDate, formatMoney, formatNumber } from '../utils/format'

function Sales() {
  const {
    products,
    loading: productsLoading,
    error: productsError,
    refresh: refreshProducts
  } = useProducts()
  const {
    sales,
    total,
    page,
    pageSize,
    totalPages,
    goToPage,
    loading,
    submitting,
    error,
    successMessage,
    createSale,
    cancelSale,
    itemsBySale,
    loadingItemsFor,
    loadSaleItems
  } = useSales()
  const reports = useSalesReports()
  const [cancelingSale, setCancelingSale] = useState(null)

  async function handleCreateSale(payload) {
    const success = await createSale(payload)
    if (success) {
      await refreshProducts()
      await reports.refresh()
    }
    return success
  }

  async function handleCancel() {
    const sale = cancelingSale
    setCancelingSale(null)

    const success = await cancelSale(sale.id)
    if (success) {
      await refreshProducts()
      await reports.refresh()
    }
  }

  return (
    <div className={PAGE}>
      <PageHeader
        title="Ventas"
        description="Registra nuevas ventas, revisa el historial y analiza tus reportes."
      />

      {error && <Alert type="error">{error}</Alert>}
      {successMessage && <Alert type="success">{successMessage}</Alert>}

      {productsError ? (
        <Alert type="error">{productsError}</Alert>
      ) : productsLoading && products.length === 0 ? (
        <ListSkeleton rows={4} label="Cargando productos..." />
      ) : products.length === 0 ? (
        <p className={`${PANEL} ${EMPTY}`}>
          No hay productos registrados todavía. Crea uno en la pestaña &quot;Productos&quot; antes
          de registrar ventas.
        </p>
      ) : (
        <SaleForm products={products} submitting={submitting} onSubmit={handleCreateSale} />
      )}

      <section aria-labelledby="historial-ventas">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-8">
          <h2 id="historial-ventas" className={SECTION_TITLE}>
            Historial de ventas
          </h2>
          <p className={`tabular-nums ${HINT}`}>
            {loading ? 'Cargando...' : `${formatNumber(total)} ${total === 1 ? 'venta' : 'ventas'}`}
          </p>
        </div>
        {loading && sales.length === 0 ? (
          <ListSkeleton rows={6} label="Cargando ventas..." />
        ) : error && sales.length === 0 ? (
          <p className={HINT}>No se pudo cargar esta información.</p>
        ) : (
          <div aria-busy={loading} className={loading ? 'opacity-60' : ''}>
            <SalesHistoryTable
              sales={sales}
              disabled={submitting || loading}
              itemsBySale={itemsBySale}
              loadingItemsFor={loadingItemsFor}
              onToggleDetail={loadSaleItems}
              onCancel={setCancelingSale}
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

      <section aria-labelledby="reportes" className="border-t border-ink-200 pt-8">
        <h2 id="reportes" className={`mb-4 ${SECTION_TITLE}`}>
          Reportes
        </h2>
        {reports.error && (
          <div className="mb-4">
            <Alert type="error">{reports.error}</Alert>
          </div>
        )}
        <SalesReports
          from={reports.from}
          to={reports.to}
          onFromChange={reports.setFrom}
          onToChange={reports.setTo}
          metric={reports.metric}
          onMetricChange={reports.setMetric}
          summary={reports.summary}
          topProducts={reports.topProducts}
          loading={reports.loading}
        />
      </section>

      {cancelingSale && (
        <ConfirmDialog
          danger
          title={`¿Anular la venta del ${formatIsoDate(cancelingSale.sale_date)} por ${formatMoney(cancelingSale.total)}?`}
          confirmLabel="Anular venta"
          cancelLabel="Conservar venta"
          onConfirm={handleCancel}
          onCancel={() => setCancelingSale(null)}
        >
          El stock se restaurará.
        </ConfirmDialog>
      )}
    </div>
  )
}

export default Sales
