import { useBackup } from '../hooks/useBackup'
import Alert from '../components/Alert'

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

function Spinner({ className = 'border-white/40 border-t-white' }) {
  return (
    <span
      className={`h-4 w-4 animate-spin rounded-full border-2 ${className}`}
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

  const handleRestore = (fileName) => {
    const confirmed = window.confirm(
      `¿Restaurar la copia "${fileName}"?\n\nSe creará una copia de seguridad de los datos actuales antes de reemplazarlos y la aplicación se reiniciará automáticamente.`
    )
    if (!confirmed) return
    restoreBackup(fileName)
  }

  const handleRestoreFromFile = () => {
    const confirmed = window.confirm(
      '¿Restaurar una copia de seguridad desde un archivo externo?\n\nSe creará una copia de seguridad de los datos actuales antes de reemplazarlos y la aplicación se reiniciará automáticamente.'
    )
    if (!confirmed) return
    restoreFromFile()
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 ring-1 ring-teal-100">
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
              <ellipse cx="12" cy="5" rx="8" ry="3" />
              <path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
              <path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
            </svg>
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Copias de seguridad
            </h1>
            <p className="text-sm text-slate-500">
              Protege la información del consultorio creando y restaurando copias de la base de
              datos.
            </p>
          </div>
        </div>
      </header>

      {(error || successMessage) && (
        <div className="flex flex-col gap-3">
          {error && <Alert type="error">{error}</Alert>}
          {successMessage && <Alert type="success">{successMessage}</Alert>}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-800">Copia manual</h2>
          <p className="mt-1 text-xs text-slate-500">
            Genera una copia de seguridad de toda la información del consultorio en este momento.
          </p>
        </div>
        <div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">
            Usa este botón cuando quieras respaldar los datos del consultorio en ese momento.
          </p>
          <button
            type="button"
            onClick={createManualBackup}
            disabled={busy}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {activeAction === 'create' ? (
              <Spinner />
            ) : (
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
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <path d="m7 10 5 5 5-5" />
                <path d="M12 15V3" />
              </svg>
            )}
            {activeAction === 'create' ? 'Creando copia...' : 'Crear copia de seguridad ahora'}
          </button>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">Copias disponibles</h2>
            <p className="mt-1 text-xs text-slate-500">
              Selecciona una copia anterior para restaurar los datos del consultorio.
            </p>
          </div>
          {!loading && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {backups.length} {backups.length === 1 ? 'copia' : 'copias'}
            </span>
          )}
        </div>

        {loading ? (
          <div className="px-5 py-6 text-sm text-slate-500">Cargando copias de seguridad…</div>
        ) : backups.length === 0 ? (
          <div className="px-5 py-6 text-sm text-slate-500">
            Aún no hay copias de seguridad guardadas.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Fecha</th>
                  <th className="px-5 py-3">Tamaño</th>
                  <th className="px-5 py-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {backups.map((backup) => {
                  const isRestoring =
                    activeAction === 'restore' && restoringFile === backup.fileName
                  return (
                    <tr key={backup.fileName} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-800">
                          {formatDate(backup.createdAt)}
                        </div>
                        <div className="font-mono text-xs text-slate-500">{backup.fileName}</div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                        {formatBytes(backup.sizeBytes)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleRestore(backup.fileName)}
                          disabled={busy}
                          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isRestoring && (
                            <Spinner className="border-slate-300 border-t-slate-600" />
                          )}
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

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-800">Otras acciones</h2>
          <p className="mt-1 text-xs text-slate-500">
            Restaura una copia guardada fuera de la aplicación o exporta una copia a otro disco.
          </p>
        </div>
        <div className="flex flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={handleRestoreFromFile}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {activeAction === 'restoreFromFile' && (
              <Spinner className="border-slate-300 border-t-slate-600" />
            )}
            {activeAction === 'restoreFromFile' ? 'Restaurando…' : 'Restaurar desde archivo…'}
          </button>

          <button
            type="button"
            onClick={exportCopy}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {activeAction === 'export' && (
              <Spinner className="border-slate-300 border-t-slate-600" />
            )}
            {activeAction === 'export' ? 'Guardando copia…' : 'Guardar copia en otro disco…'}
          </button>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-800">Copia automática</h2>
        </div>
        <div className="flex items-start gap-3 px-5 py-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-slate-100">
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
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </span>
          <p className="text-sm text-slate-600">
            La aplicación también crea una copia automática, como máximo una vez al día, cada vez
            que se abre.
          </p>
        </div>
      </section>
    </div>
  )
}

export default Backup
