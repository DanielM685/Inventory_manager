import DirectionIcon from './DirectionIcon'
import { formatQuantity } from '../utils/format'

const dateFormatter = new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short' })

function formatDate(isoString) {
  return dateFormatter.format(new Date(isoString))
}

function originLabel(origin) {
  if (origin?.type === 'procedure') return `Procedimiento: ${origin.name}`
  if (origin?.type === 'sale') return 'Venta de productos'
  return null
}

function MovementHistoryTable({ movements }) {
  if (movements.length === 0) {
    return <p className="text-[15px] text-ink-500">No hay movimientos registrados.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[15px]">
        <thead>
          <tr className="text-left text-[13px] text-ink-500">
            <th className="pb-2.5 pr-4 font-medium">Producto</th>
            <th className="pb-2.5 pr-4 font-medium">Tipo</th>
            <th className="pb-2.5 pr-4 text-right font-medium">Cantidad</th>
            <th className="pb-2.5 text-right font-medium">Fecha</th>
          </tr>
        </thead>
        <tbody>
          {movements.map((movement) => {
            const isEntry = movement.type === 'ENTRY'
            const tone = isEntry ? 'text-moss-600' : 'text-sienna-600'
            const origin = originLabel(movement.origin)
            return (
              <tr
                key={movement.id}
                className="border-t border-ink-200 align-baseline transition-colors hover:bg-ink-50"
              >
                <td className="py-2.5 pr-4 text-ink-900">
                  <span className="block break-words font-semibold">{movement.product_name}</span>
                  {origin && (
                    <span className="mt-0.5 block break-words text-sm font-normal text-ink-500">
                      {origin}
                    </span>
                  )}
                </td>
                <td className="py-2.5 pr-4">
                  <span
                    className={`inline-flex items-baseline gap-1.5 font-medium ${tone}`}
                    aria-label={isEntry ? 'Movimiento de entrada' : 'Movimiento de salida'}
                  >
                    <DirectionIcon isEntry={isEntry} className="h-3.5 w-3.5 translate-y-0.5" />
                    {isEntry ? 'Entrada' : 'Salida'}
                  </span>
                </td>
                <td className="py-2.5 pr-4 text-right font-semibold tabular-nums text-ink-900">
                  {isEntry ? '+' : '−'}
                  {formatQuantity(movement.quantity, movement.product_unit)}
                </td>
                <td className="whitespace-nowrap py-2.5 text-right text-sm tabular-nums text-ink-500">
                  {formatDate(movement.created_at)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default MovementHistoryTable
