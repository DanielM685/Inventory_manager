import { useBackup } from '../hooks/useBackup'
import Alert from '../components/Alert'

function Backup() {
  const { submitting, error, successMessage, createManualBackup } = useBackup()

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold text-slate-800">Copias de seguridad</h1>

      <p className="text-sm text-slate-600">
        Crea una copia de seguridad de la información del consultorio. La aplicación también crea
        una copia automática, como máximo una vez al día, cada vez que se abre.
      </p>

      {error && <Alert type="error">{error}</Alert>}
      {successMessage && <Alert type="success">{successMessage}</Alert>}

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <button
          onClick={createManualBackup}
          disabled={submitting}
          className="rounded bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Creando copia...' : 'Crear copia de seguridad ahora'}
        </button>
      </div>
    </div>
  )
}

export default Backup
