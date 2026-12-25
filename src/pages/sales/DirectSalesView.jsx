import { useState } from 'react'
import { useProducts } from '../../hooks/useProducts'
import { useSales } from '../../hooks/useSales'
import SaleForm from '../../components/SaleForm'
import SalesHistoryTable from '../../components/SalesHistoryTable'
import ConfirmDialog from '../../components/ConfirmDialog'
import ListSkeleton from '../../components/ListSkeleton'
import Pagination from '../../components/Pagination'
import Alert from '../../components/Alert'
import { EMPTY, HINT, PANEL, SECTION_TITLE } from '../../components/styles'
import { formatIsoDate, formatMoney, formatNumber } from '../../utils/format'

function DirectSalesView() {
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
  const [cancelingSale, setCancelingSale] = useState(null)
  const sellableProducts = products.filter((product) => product.is_sellable === 1)

  async function handleCreateSale(payload) {
    const success = await createSale(payload)
    // Refresca el stock tanto si la venta se guardo como si fallo; el formulario
    // sigue montado mientras haya productos, asi que no se pierde lo escrito.
    await refreshProducts()
    return success
  }

  async function handleCancel() {
    const sale = cancelingSale
    setCancelingSale(null)

    const success = await cancelSale(sale.id)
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

      {productsError && <Alert type="error">{productsError}</Alert>}

      {products.length === 0 ? (
        productsError ? null : productsLoading ? (
          <ListSkeleton rows={4} label="Cargando productos..." />
        ) : (
          <p className={`${PANEL} ${EMPTY}`}>
            No hay productos registrados todavía. Crea uno en la pestaña &quot;Productos&quot; antes
            de registrar ventas.
          </p>
        )
      ) : sellableProducts.length === 0 ? (
        <p className={`${PANEL} ${EMPTY}`}>
          Ningún producto se vende suelto todavía. Para ofrecer uno aquí, marca «También se vende
          suelto» en la pestaña &quot;Productos&quot;.
        </p>
      ) : (
        <SaleForm products={sellableProducts} submitting={submitting} onSubmit={handleCreateSale} />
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
    </>
  )
}

export default DirectSalesView
