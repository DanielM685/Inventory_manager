import { useProducts } from '../hooks/useProducts'
import { useSales } from '../hooks/useSales'
import { useSalesReports } from '../hooks/useSalesReports'
import SaleForm from '../components/SaleForm'
import SalesHistoryTable from '../components/SalesHistoryTable'
import SalesReports from '../components/SalesReports'
import Pagination from '../components/Pagination'
import Alert from '../components/Alert'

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

  async function handleCreateSale(payload) {
    const success = await createSale(payload)
    if (success) {
      await refreshProducts()
      await reports.refresh()
    }
    return success
  }

  async function handleCancel(sale) {
    const confirmed = window.confirm(
      `¿Anular la venta del ${sale.sale_date} por $${sale.total.toLocaleString('es-CO')}? El stock se restaurará.`
    )
    if (!confirmed) return

    const success = await cancelSale(sale.id)
    if (success) {
      await refreshProducts()
      await reports.refresh()
    }
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
      <header className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Ventas</h1>
        <p className="mt-1 text-sm text-slate-500">
          Registra nuevas ventas, revisa el historial y analiza tus reportes.
        </p>
      </header>

      {(error || successMessage) && (
        <div className="flex flex-col gap-3">
          {error && <Alert type="error">{error}</Alert>}
          {successMessage && <Alert type="success">{successMessage}</Alert>}
        </div>
      )}

      {productsError ? (
        <Alert type="error">{productsError}</Alert>
      ) : productsLoading && products.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
          Cargando productos...
        </p>
      ) : products.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
          No hay productos registrados todavía. Crea uno en la pestaña &quot;Productos&quot; antes
          de registrar ventas.
        </p>
      ) : (
        <SaleForm products={products} submitting={submitting} onSubmit={handleCreateSale} />
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="text-lg font-semibold text-slate-900">Historial de ventas</h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            {loading ? 'Cargando...' : `${total} ${total === 1 ? 'venta' : 'ventas'}`}
          </span>
        </div>
        <div className="p-4">
          {loading ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
              Cargando ventas...
            </p>
          ) : (
            <SalesHistoryTable
              sales={sales}
              disabled={submitting}
              itemsBySale={itemsBySale}
              loadingItemsFor={loadingItemsFor}
              onToggleDetail={loadSaleItems}
              onCancel={handleCancel}
            />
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

      <section>
        <div className="mb-3 border-b border-slate-200 pb-2">
          <h2 className="text-lg font-semibold text-slate-900">Reportes</h2>
        </div>
        {reports.error && (
          <div className="mb-3">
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
    </div>
  )
}

export default Sales
