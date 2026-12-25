import { useState } from 'react'
import { useProcedureTemplates } from '../../hooks/useProcedureTemplates'
import { useProducts } from '../../hooks/useProducts'
import TemplateForm from '../../components/TemplateForm'
import TemplateTable from '../../components/TemplateTable'
import ConfirmDialog from '../../components/ConfirmDialog'
import ListSkeleton from '../../components/ListSkeleton'
import Alert from '../../components/Alert'
import { BUTTON_PRIMARY, HINT, SECTION_TITLE } from '../../components/styles'

function TemplatesView() {
  const {
    templates,
    loading,
    submitting,
    error,
    successMessage,
    createTemplate,
    updateTemplate,
    removeTemplate
  } = useProcedureTemplates()
  const { products, loading: productsLoading, error: productsError } = useProducts()

  const [formOpen, setFormOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState(null)
  const [deletingTemplate, setDeletingTemplate] = useState(null)

  function openCreateForm() {
    setEditingTemplate(null)
    setFormOpen(true)
  }

  function openEditForm(template) {
    setEditingTemplate(template)
    setFormOpen(true)
  }

  function closeForm() {
    setFormOpen(false)
    setEditingTemplate(null)
  }

  async function handleSubmit(payload) {
    const success = editingTemplate
      ? await updateTemplate(editingTemplate.id, payload)
      : await createTemplate(payload)

    if (success) {
      closeForm()
    }
  }

  async function handleDelete() {
    const template = deletingTemplate
    setDeletingTemplate(null)
    const success = await removeTemplate(template.id, template.name)
    if (success && editingTemplate?.id === template.id) {
      closeForm()
    }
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

      {formOpen && (
        <TemplateForm
          key={editingTemplate?.id ?? 'nuevo'}
          initialTemplate={editingTemplate}
          products={products}
          productsLoading={productsLoading}
          productsError={productsError}
          submitting={submitting}
          onSubmit={handleSubmit}
          onCancel={closeForm}
        />
      )}

      <section aria-labelledby="vista-frecuentes">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <div className="flex items-baseline gap-3">
            <h2 id="vista-frecuentes" className={SECTION_TITLE}>
              Procedimientos frecuentes
            </h2>
            <p className={`tabular-nums ${HINT}`}>
              {loading
                ? 'Cargando…'
                : `${templates.length} ${templates.length === 1 ? 'frecuente' : 'frecuentes'}`}
            </p>
          </div>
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
            Nuevo frecuente
          </button>
        </div>

        {loading && templates.length === 0 ? (
          <ListSkeleton rows={4} label="Cargando procedimientos frecuentes..." />
        ) : error && templates.length === 0 ? (
          <p className={HINT}>No se pudo cargar esta información.</p>
        ) : (
          <div aria-busy={loading} className={loading ? 'opacity-60' : ''}>
            <TemplateTable
              templates={templates}
              disabled={submitting || loading}
              onEdit={openEditForm}
              onDelete={setDeletingTemplate}
            />
          </div>
        )}
      </section>

      {deletingTemplate && (
        <ConfirmDialog
          danger
          title={`¿Eliminar "${deletingTemplate.name}"?`}
          confirmLabel="Eliminar"
          onConfirm={handleDelete}
          onCancel={() => setDeletingTemplate(null)}
        >
          Los procedimientos ya registrados no cambian.
        </ConfirmDialog>
      )}
    </>
  )
}

export default TemplatesView
