import { Fragment, useState } from 'react'
import {
  EMPTY,
  HINT,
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
import { formatIsoDate, formatMoney, formatNumber, formatQuantity } from '../utils/format'

// Detalle de insumos de un procedimiento. Usa siempre unit_cost guardado en
// procedure_items, nunca el costo actual del producto (PROCEDIMIENTOS_SPEC.md 5.2 y 8.2).
function ProcedureDetail({ items, loading }) {
  if (loading) {
    return <p className={HINT}>Cargando detalle...</p>
  }

  if (!items || items.length === 0) {
    return <p className={HINT}>Este procedimiento no usó insumos.</p>
  }

  return (
    <table className={TABLE}>
      <thead>
        <tr>
          <th className={TH}>Insumo</th>
          <th className={TH_NUMBER}>Cantidad</th>
          <th className={TH_NUMBER}>Costo unitario</th>
          <th className={TH_NUMBER}>Costo</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className="border-t border-ink-300 align-baseline">
            <td className={TD}>{item.product_name}</td>
            <td className={TD_NUMBER}>{formatQuantity(item.quantity, item.product_unit)}</td>
            <td className={TD_NUMBER}>{formatMoney(item.unit_cost)}</td>
            <td className={`${TD_NUMBER} font-semibold text-ink-900`}>
              {formatMoney(item.unit_cost * item.quantity)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ProcedureHistoryTable({
  procedures,
  disabled,
  itemsByProcedure,
  loadingItemsFor,
  onToggleDetail,
  onCancel
}) {
  const [expandedId, setExpandedId] = useState(null)

  if (procedures.length === 0) {
    return <p className={EMPTY}>No hay procedimientos registrados todavía.</p>
  }

  function handleToggle(procedureId) {
    const next = expandedId === procedureId ? null : procedureId
    setExpandedId(next)
    if (next !== null) onToggleDetail(next)
  }

  return (
    <div className={TABLE_SCROLL}>
      <table className={TABLE}>
        <thead>
          <tr>
            <th className={TH}>Fecha</th>
            <th className={TH}>Procedimiento</th>
            <th className={TH_NUMBER}>Insumos</th>
            <th className={TH_NUMBER}>Cobrado</th>
            <th className={TH_NUMBER}>Ganancia</th>
            <th className={TH_NUMBER}>
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {procedures.map((procedure) => {
            const isOpen = expandedId === procedure.id
            const isCourtesy = procedure.price === 0
            const hasMissingCost = Boolean(procedure.missing_cost)
            const isNegativeProfit = procedure.profit < 0

            return (
              <Fragment key={procedure.id}>
                <tr className={TR}>
                  <td className={`${TD} whitespace-nowrap tabular-nums`}>
                    {formatIsoDate(procedure.procedure_date)}
                  </td>
                  <td className={TD}>
                    <span className="font-medium text-ink-900">{procedure.name}</span>
                    {(isCourtesy || hasMissingCost) && (
                      <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs font-medium">
                        {isCourtesy && <span className="text-ink-500">Cortesía</span>}
                        {hasMissingCost && <span className="text-ochre-700">Falta un costo</span>}
                      </div>
                    )}
                  </td>
                  <td className={TD_NUMBER}>{formatNumber(procedure.item_count)}</td>
                  <td className={`${TD_NUMBER} whitespace-nowrap font-semibold text-ink-900`}>
                    {formatMoney(procedure.price)}
                  </td>
                  <td
                    className={`${TD_NUMBER} whitespace-nowrap font-semibold ${
                      isNegativeProfit ? 'text-brick-600' : 'text-ink-900'
                    }`}
                  >
                    {formatMoney(procedure.profit)}
                  </td>
                  <td className={`${TD_NUMBER} whitespace-nowrap`}>
                    <button
                      type="button"
                      onClick={() => handleToggle(procedure.id)}
                      aria-expanded={isOpen}
                      className={ROW_ACTION_DEFAULT}
                    >
                      {isOpen ? 'Ocultar detalle' : 'Ver detalle'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onCancel(procedure)}
                      disabled={disabled}
                      className={`${ROW_ACTION_DANGER} -mr-2 ml-1`}
                    >
                      Anular
                    </button>
                  </td>
                </tr>
                {isOpen && (
                  <tr>
                    <td colSpan={6} className="pb-4">
                      <div className="rounded-lg bg-ink-100 px-4 py-3">
                        <ProcedureDetail
                          items={itemsByProcedure[procedure.id]}
                          loading={loadingItemsFor === procedure.id}
                        />
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default ProcedureHistoryTable
