import {
  EMPTY,
  ROW_ACTION_DANGER,
  ROW_ACTION_DEFAULT,
  TABLE,
  TABLE_SCROLL,
  TD,
  TD_NUMBER,
  TH,
  TH_NUMBER,
  TR
} from './styles'
import { formatMoney, formatQuantity } from '../utils/format'

function formatSuppliesSummary(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return null
  }
  return items
    .map((item) => `${formatQuantity(item.quantity, item.product_unit)} de ${item.product_name}`)
    .join(', ')
}

function TemplateTable({ templates, disabled, onEdit, onDelete }) {
  if (templates.length === 0) {
    return (
      <p className={EMPTY}>
        Guarda aquí los procedimientos que más haces, con sus insumos habituales, para registrarlos
        más rápido.
      </p>
    )
  }

  return (
    <div className={TABLE_SCROLL}>
      <table className={`${TABLE} min-w-[640px]`}>
        <thead>
          <tr>
            <th className={TH}>Nombre</th>
            <th className={`${TH_NUMBER} whitespace-nowrap`}>Precio sugerido</th>
            <th className={TH}>Insumos</th>
            <th className={TH_NUMBER}>
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {templates.map((template) => {
            const summary = formatSuppliesSummary(template.items)
            return (
              <tr key={template.id} className={TR}>
                <td className={`${TD} max-w-[260px] break-words font-semibold text-ink-900`}>
                  {template.name}
                </td>
                <td className={`${TD_NUMBER} whitespace-nowrap`}>
                  {template.suggested_price === null || template.suggested_price === undefined
                    ? '—'
                    : formatMoney(template.suggested_price)}
                </td>
                <td className={TD}>
                  {summary ?? <span className="text-ink-500">Sin insumos</span>}
                </td>
                <td className={`${TD_NUMBER} whitespace-nowrap`}>
                  <button
                    type="button"
                    onClick={() => onEdit(template)}
                    disabled={disabled}
                    aria-label={`Editar ${template.name}`}
                    className={ROW_ACTION_DEFAULT}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(template)}
                    disabled={disabled}
                    aria-label={`Eliminar ${template.name}`}
                    className={`${ROW_ACTION_DANGER} -mr-2 ml-1`}
                  >
                    Eliminar
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default TemplateTable
