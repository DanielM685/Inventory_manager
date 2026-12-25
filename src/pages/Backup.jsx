import { useState } from 'react'
import { useBackup } from '../hooks/useBackup'
import ConfirmDialog from '../components/ConfirmDialog'
import ListSkeleton from '../components/ListSkeleton'
import PageHeader from '../components/PageHeader'
import Alert from '../components/Alert'
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  EMPTY,
  HINT,
  PAGE,
  PANEL,
  ROW_ACTION_DEFAULT,
  SECTION_TITLE,
  TABLE,
  TABLE_SCROLL,
  TD,
  TD_NUMBER,
  TH,
  TH_NUMBER,
  TR
} from '../components/styles'

const dateFormatter = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short'
})

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return dateFormatter.format(date)
}

function formatBytes(bytes) {
  if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes < 0) {
    return '—'
  }
  if (bytes < 1024) {
    return `${bytes} B`
  }
  const kb = bytes / 1024
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`
  }
  const mb = kb / 1024
  return `${mb.toFixed(2)} MB`
}

function Spinner() {
  return (
    <span
      className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
      aria-hidden="true"
    />
  )
}

function Backup() {
  const {
    backups,
    loading,
    busy,
    activeAction,
    restoringFile,
    error,
    successMessage,
    createManualBackup,
    restoreBackup,
    restoreFromFile,
    exportCopy
  } = useBackup()
  // null, { fileName } para una copia de la lista o { external: true } para un archivo.
  const [pendingRestore, setPendingRestore] = useState(null)

  const handleRestore = () => {
    const pending = pendingRestore
    setPendingRestore(null)
    if (pending.external) restoreFromFile()
    else restoreBackup(pending.fileName)
  }

  return (
    <div className={PAGE}>
      <PageHeader
        title="Copias de seguridad"
        description="Protege la información del consultorio creando y restaurando copias de la base de datos."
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

      <section
        aria-labelledby="copia-manual"
        className={`flex flex-wrap items-center justify-between gap-x-8 gap-y-4 ${PANEL}`}
      >
        <div className="max-w-[65ch] flex-1 basis-80">
          <h2 id="copia-manual" className={SECTION_TITLE}>
            Copia manual
          </h2>
          <p className={`mt-0.5 ${HINT}`}>
            Genera una copia de seguridad de toda la información del consultorio en este momento.
          </p>
        </div>
        <button
          type="button"
          onClick={createManualBackup}
          disabled={busy}
          className={BUTTON_PRIMARY}
        >
          {activeAction === 'create' && <Spinner />}
          {activeAction === 'create' ? 'Creando copia...' : 'Crear copia de seguridad ahora'}
        </button>
      </section>

      <div className="grid gap-x-12 gap-y-10 min-[860px]:grid-cols-[7fr_5fr] min-[1200px]:gap-x-16">
        <section aria-labelledby="copias-disponibles">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6">
            <h2 id="copias-disponibles" className={SECTION_TITLE}>
              Copias disponibles
            </h2>
            {!loading && (
              <p className={`tabular-nums ${HINT}`}>
                {backups.length} {backups.length === 1 ? 'copia' : 'copias'}
              </p>
            )}
          </div>
          <p className={`mb-4 mt-0.5 ${HINT}`}>
            Selecciona una copia anterior para restaurar los datos del consultorio.
          </p>

          {loading ? (
            <ListSkeleton label="Cargando copias de seguridad…" />
          ) : backups.length === 0 ? (
            <p className={EMPTY}>
              {error
                ? 'No se pudo cargar esta información.'
                : 'Aún no hay copias de seguridad guardadas.'}
            </p>
          ) : (
            <div className={TABLE_SCROLL}>
              <table className={TABLE}>
                <thead>
                  <tr>
                    <th className={TH}>Fecha</th>
                    <th className={TH_NUMBER}>Tamaño</th>
                    <th className={TH_NUMBER}>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {backups.map((backup) => {
                    const isRestoring =
                      activeAction === 'restore' && restoringFile === backup.fileName
                    return (
                      <tr key={backup.fileName} className={TR}>
                        <td className={TD}>
                          <span className="block font-semibold text-ink-900">
                            {formatDate(backup.createdAt)}
                          </span>
                          <span className="block break-all text-[13px] text-ink-500">
                            {backup.fileName}
                          </span>
                        </td>
                        <td className={`${TD_NUMBER} whitespace-nowrap`}>
                          {formatBytes(backup.sizeBytes)}
                        </td>
                        <td className={TD_NUMBER}>
                          <button
                            type="button"
                            onClick={() => setPendingRestore({ fileName: backup.fileName })}
                            disabled={busy}
                            aria-label={`${isRestoring ? 'Restaurando…' : 'Restaurar'} ${backup.fileName}`}
                            className={`${ROW_ACTION_DEFAULT} -mr-2 inline-flex items-center gap-2`}
                          >
                            {isRestoring && <Spinner />}
                            {isRestoring ? 'Restaurando…' : 'Restaurar'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="flex flex-col gap-10">
          <section aria-labelledby="otras-acciones">
            <h2 id="otras-acciones" className={SECTION_TITLE}>
              Otras acciones
            </h2>
            <p className={`mb-4 mt-0.5 ${HINT}`}>
              Restaura una copia guardada fuera de la aplicación o exporta una copia a otro disco.
            </p>
            <div className="flex flex-col items-start gap-3">
              <button
                type="button"
                onClick={() => setPendingRestore({ external: true })}
                disabled={busy}
                className={BUTTON_SECONDARY}
              >
                {activeAction === 'restoreFromFile' && <Spinner />}
                {activeAction === 'restoreFromFile' ? 'Restaurando…' : 'Restaurar desde archivo…'}
              </button>
              <button
                type="button"
                onClick={exportCopy}
                disabled={busy}
                className={BUTTON_SECONDARY}
              >
                {activeAction === 'export' && <Spinner />}
                {activeAction === 'export' ? 'Guardando copia…' : 'Guardar copia en otro disco…'}
              </button>
            </div>
          </section>

          <section aria-labelledby="copia-automatica">
            <h2 id="copia-automatica" className={SECTION_TITLE}>
              Copia automática
            </h2>
            <p className={`mt-0.5 ${HINT}`}>
              La aplicación también crea una copia automática, como máximo una vez al día, cada vez
              que se abre.
            </p>
          </section>
        </div>
      </div>

      {pendingRestore && (
        <ConfirmDialog
          title={
            pendingRestore.external
              ? '¿Restaurar una copia de seguridad desde un archivo externo?'
              : `¿Restaurar la copia "${pendingRestore.fileName}"?`
          }
          confirmLabel="Restaurar"
          onConfirm={handleRestore}
          onCancel={() => setPendingRestore(null)}
        >
          Se creará una copia de seguridad de los datos actuales antes de reemplazarlos y la
          aplicación se reiniciará automáticamente.
        </ConfirmDialog>
      )}
    </div>
  )
}

export default Backup
