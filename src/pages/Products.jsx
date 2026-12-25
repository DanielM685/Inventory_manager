import { useState } from 'react'
import { useProducts } from '../hooks/useProducts'
import ProductForm from '../components/ProductForm'
import ProductTable from '../components/ProductTable'
import ConfirmDialog from '../components/ConfirmDialog'
import ListSkeleton from '../components/ListSkeleton'
import PageHeader from '../components/PageHeader'
import Alert from '../components/Alert'
import { BUTTON_PRIMARY, FIELD, HINT, PAGE, SECTION_TITLE } from '../components/styles'

function Products() {
  const {
    products,
    loading,
    submitting,
    error,
    successMessage,
    searchTerm,
    search,
    createProduct,
    updateProduct,
    removeProduct
  } = useProducts()

  const [formOpen, setFormOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [deletingProduct, setDeletingProduct] = useState(null)

  function openCreateForm() {
    setEditingProduct(null)
    setFormOpen(true)
  }

  function openEditForm(product) {
    setEditingProduct(product)
    setFormOpen(true)
  }

  function closeForm() {
    setFormOpen(false)
    setEditingProduct(null)
  }

  async function handleSubmit(payload) {
    const success = editingProduct
      ? await updateProduct(editingProduct.id, payload)
      : await createProduct(payload)

    if (success) {
      closeForm()
    }
  }

  async function handleDelete() {
    const product = deletingProduct
    setDeletingProduct(null)
    await removeProduct(product.id, product.name)
  }

  return (
    <div className={PAGE}>
      <PageHeader
        title="Productos"
        description="Catálogo de insumos y control de existencias del consultorio."
      >
        <button
          type="button"
          onClick={openCreateForm}
          disabled={submitting}
          className={BUTTON_PRIMARY}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          Nuevo producto
        </button>
      </PageHeader>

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

      {formOpen && (
        <ProductForm
          key={editingProduct?.id ?? 'nuevo'}
          initialProduct={editingProduct}
          submitting={submitting}
          onSubmit={handleSubmit}
          onCancel={closeForm}
        />
      )}

      <section aria-labelledby="inventario">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <div className="flex items-baseline gap-3">
            <h2 id="inventario" className={SECTION_TITLE}>
              Inventario
            </h2>
            <p className={`tabular-nums ${HINT}`}>
              {loading
                ? 'Cargando…'
                : `${products.length} ${products.length === 1 ? 'producto' : 'productos'}`}
            </p>
          </div>
          <div className="relative w-full min-[640px]:w-80">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-500"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="6.5" />
              <path d="m20 20-4.2-4.2" />
            </svg>
            <input
              type="text"
              aria-label="Buscar por nombre"
              placeholder="Buscar por nombre..."
              value={searchTerm}
              onChange={(e) => search(e.target.value)}
              className={`${FIELD} pl-10`}
            />
          </div>
        </div>

        {loading && products.length === 0 ? (
          <ListSkeleton rows={8} label="Cargando productos..." />
        ) : error && products.length === 0 ? (
          <p className={HINT}>No se pudo cargar esta información.</p>
        ) : (
          <div aria-busy={loading} className={loading ? 'opacity-60' : ''}>
            <ProductTable
              products={products}
              disabled={submitting || loading}
              onEdit={openEditForm}
              onDelete={setDeletingProduct}
            />
          </div>
        )}
      </section>

      {deletingProduct && (
        <ConfirmDialog
          danger
          title={`¿Eliminar "${deletingProduct.name}"?`}
          confirmLabel="Eliminar"
          onConfirm={handleDelete}
          onCancel={() => setDeletingProduct(null)}
        >
          Esta acción no se puede deshacer.
        </ConfirmDialog>
      )}
    </div>
  )
}

export default Products
