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
import { formatMoney, formatNumber } from '../utils/format'

function getStockLevel(quantity, minimum) {
  if (quantity <= 0) return 'agotado'
  if (quantity <= minimum) return 'bajo'
  return 'normal'
}

const STOCK_STATES = {
  agotado: { label: 'Agotado', className: 'font-semibold text-brick-600' },
  bajo: { label: 'Stock bajo', className: 'font-semibold text-ochre-700' },
  normal: { label: 'Normal', className: '' }
}

function ProductTable({ products, disabled, onEdit, onDelete }) {
  if (products.length === 0) {
    return (
      <div className={EMPTY}>
        <p className="font-semibold text-ink-900">No hay productos para mostrar</p>
        <p className="mt-1">Ajusta la búsqueda o registra un nuevo producto para comenzar.</p>
      </div>
    )
  }

  return (
    <div className={TABLE_SCROLL}>
      <table className={`${TABLE} min-w-[820px]`}>
        <thead>
          <tr>
            <th className={TH}>Nombre</th>
            <th className={TH}>Categoría</th>
            <th className={TH_NUMBER}>Cantidad</th>
            <th className={TH}>Estado</th>
            <th className={TH_NUMBER}>Cantidad mínima</th>
            <th className={TH_NUMBER}>Precio de venta</th>
            <th className={TH_NUMBER}>
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const state = STOCK_STATES[getStockLevel(product.quantity, product.minimum_quantity)]
            return (
              <tr key={product.id} className={TR}>
                <td className={`${TD} font-semibold text-ink-900`}>{product.name}</td>
                <td className={TD}>{product.category || '—'}</td>
                <td className={`${TD_NUMBER} font-semibold text-ink-900`}>
                  {formatNumber(product.quantity)}
                </td>
                <td className={`${TD} whitespace-nowrap text-sm ${state.className}`}>
                  {state.label}
                </td>
                <td className={TD_NUMBER}>{formatNumber(product.minimum_quantity)}</td>
                <td className={TD_NUMBER}>{formatMoney(product.sale_price)}</td>
                <td className={`${TD_NUMBER} whitespace-nowrap`}>
                  <button
                    type="button"
                    onClick={() => onEdit(product)}
                    disabled={disabled}
                    aria-label={`Editar ${product.name}`}
                    className={ROW_ACTION_DEFAULT}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(product)}
                    disabled={disabled}
                    aria-label={`Eliminar ${product.name}`}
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

export default ProductTable
