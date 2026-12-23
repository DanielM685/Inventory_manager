import { useState } from 'react'
import { useProducts } from '../hooks/useProducts'
import ProductForm from '../components/ProductForm'
import ProductTable from '../components/ProductTable'
import Alert from '../components/Alert'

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

  async function handleDelete(product) {
    const confirmed = window.confirm(
      `¿Eliminar "${product.name}"? Esta acción no se puede deshacer.`
    )
    if (!confirmed) return
    await removeProduct(product.id, product.name)
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brown-50 text-brown-600 ring-1 ring-brown-100">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M3 8.5 12 4l9 4.5v7L12 20l-9-4.5v-7Z" />
              <path d="m3 8.5 9 4.5 9-4.5" />
              <path d="M12 13v7" />
            </svg>
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink-900">Productos</h1>
            <p className="text-sm text-ink-500">
              Catálogo de insumos y control de existencias del consultorio.
            </p>
          </div>
        </div>

        <button
          onClick={openCreateForm}
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brown-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brown-700 focus-visible:ring-2 focus-visible:ring-brown-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
          Nuevo producto
        </button>
      </header>

      <div className="relative w-full sm:max-w-sm">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-400"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="m20 20-4.2-4.2" />
        </svg>
        <input
          type="text"
          placeholder="Buscar por nombre..."
          value={searchTerm}
          onChange={(e) => search(e.target.value)}
          className="w-full rounded-lg border border-ink-300 bg-white py-2.5 pr-3 pl-9 text-sm text-ink-800 shadow-sm transition placeholder:text-ink-400 focus:border-brown-500 focus:ring-2 focus:ring-brown-500/30 focus:outline-none"
        />
      </div>

      {error && <Alert type="error">{error}</Alert>}
      {successMessage && <Alert type="success">{successMessage}</Alert>}

      {formOpen && (
        <ProductForm
          key={editingProduct?.id ?? 'nuevo'}
          initialProduct={editingProduct}
          submitting={submitting}
          onSubmit={handleSubmit}
          onCancel={closeForm}
        />
      )}

      <section className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-ink-800">Inventario</h2>
            <p className="text-xs text-ink-500">Productos registrados y nivel de existencias.</p>
          </div>
          <span className="rounded-full bg-ink-100 px-2.5 py-1 text-xs font-medium text-ink-600">
            {loading
              ? 'Cargando…'
              : `${products.length} ${products.length === 1 ? 'producto' : 'productos'}`}
          </span>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 px-5 py-10 text-sm text-ink-500">
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-ink-200 border-t-brown-500"
              aria-hidden="true"
            />
            Cargando productos...
          </div>
        ) : (
          <ProductTable
            products={products}
            disabled={submitting}
            onEdit={openEditForm}
            onDelete={handleDelete}
          />
        )}
      </section>
    </div>
  )
}

export default Products
