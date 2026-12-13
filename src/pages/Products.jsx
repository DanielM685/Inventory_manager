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
    const confirmed = window.confirm(`¿Eliminar "${product.name}"? Esta acción no se puede deshacer.`)
    if (!confirmed) return
    await removeProduct(product.id, product.name)
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-800">Productos</h1>
        <button
          onClick={openCreateForm}
          disabled={submitting}
          className="rounded bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Nuevo producto
        </button>
      </div>

      <input
        type="text"
        placeholder="Buscar por nombre..."
        value={searchTerm}
        onChange={(e) => search(e.target.value)}
        className="rounded border border-slate-300 px-3 py-2 text-sm"
      />

      {error && <Alert type="error">{error}</Alert>}
      {successMessage && <Alert type="success">{successMessage}</Alert>}

      {formOpen && (
        <ProductForm
          initialProduct={editingProduct}
          submitting={submitting}
          onSubmit={handleSubmit}
          onCancel={closeForm}
        />
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        {loading ? (
          <p className="text-sm text-slate-500">Cargando productos...</p>
        ) : (
          <ProductTable
            products={products}
            disabled={submitting}
            onEdit={openEditForm}
            onDelete={handleDelete}
          />
        )}
      </div>
    </div>
  )
}

export default Products
