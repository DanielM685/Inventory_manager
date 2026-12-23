import { BUTTON_SECONDARY, HINT } from './styles'
import { formatNumber } from '../utils/format'

function Pagination({ page, totalPages, total, pageSize, onPageChange, disabled = false }) {
  if (totalPages <= 1) return null

  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  return (
    <nav
      aria-label="Paginación"
      className={`flex flex-wrap items-center justify-between gap-3 border-t border-ink-200 pt-4 tabular-nums ${HINT}`}
    >
      <p>
        Mostrando {formatNumber(from)}–{formatNumber(to)} de {formatNumber(total)}
      </p>
      <div className="flex items-center gap-4">
        <button
          type="button"
          className={BUTTON_SECONDARY}
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
        >
          Anterior
        </button>
        <span>
          Página {page} de {totalPages}
        </span>
        <button
          type="button"
          className={BUTTON_SECONDARY}
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= totalPages}
        >
          Siguiente
        </button>
      </div>
    </nav>
  )
}

export default Pagination
