import { useProducts } from '../hooks/useProducts'
import { useSales } from '../hooks/useSales'
import { useSalesReports } from '../hooks/useSalesReports'
import SaleForm from '../components/SaleForm'
import SalesHistoryTable from '../components/SalesHistoryTable'
import SalesReports from '../components/SalesReports'
import Alert from '../components/Alert'

function Sales() {
  const { products, refresh: refreshProducts } = useProducts()
  const {
    sales,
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
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold text-slate-800">Ventas</h1>

      {error && <Alert type="error">{error}</Alert>}
      {successMessage && <Alert type="success">{successMessage}</Alert>}

      {products.length === 0 ? (
        <p className="text-sm text-slate-500">
          No hay productos registrados todavía. Crea uno en la pestaña "Productos" antes de
          registrar ventas.
        </p>
      ) : (
        <SaleForm products={products} submitting={submitting} onSubmit={handleCreateSale} />
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-2 text-lg font-semibold text-slate-800">Historial de ventas</h2>
        {loading ? (
          <p className="text-sm text-slate-500">Cargando ventas...</p>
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

      <div>
        <h2 className="mb-2 text-lg font-semibold text-slate-800">Reportes</h2>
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
      </div>
    </div>
  )
}

export default Sales
