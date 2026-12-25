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

function SaleDetail({ items, loading }) {
  if (loading) {
    return <p className={HINT}>Cargando detalle...</p>
  }

  if (!items || items.length === 0) {
    return <p className={HINT}>Sin líneas para mostrar.</p>
  }

  return (
    <table className={TABLE}>
      <thead>
        <tr>
          <th className={TH}>Producto</th>
          <th className={TH_NUMBER}>Cantidad</th>
          <th className={TH_NUMBER}>Precio unitario</th>
          <th className={TH_NUMBER}>Subtotal</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className="border-t border-ink-300 align-baseline">
            <td className={TD}>{item.product_name}</td>
            <td className={TD_NUMBER}>{formatQuantity(item.quantity, item.product_unit)}</td>
            <td className={TD_NUMBER}>{formatMoney(item.unit_price)}</td>
            <td className={`${TD_NUMBER} font-semibold text-ink-900`}>
              {formatMoney(item.unit_price * item.quantity)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function SalesHistoryTable({
  sales,
  disabled,
  itemsBySale,
  loadingItemsFor,
  onToggleDetail,
  onCancel
}) {
  const [expandedId, setExpandedId] = useState(null)

  if (sales.length === 0) {
    return <p className={EMPTY}>No hay ventas registradas todavía.</p>
  }

  function handleToggle(saleId) {
    const next = expandedId === saleId ? null : saleId
    setExpandedId(next)
    if (next !== null) onToggleDetail(next)
  }

  return (
    <div className={TABLE_SCROLL}>
      <table className={TABLE}>
        <thead>
          <tr>
            <th className={TH}>Fecha</th>
            <th className={TH_NUMBER}>Productos</th>
            <th className={TH_NUMBER}>Total</th>
            <th className={TH_NUMBER}>
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {sales.map((sale) => {
            const isOpen = expandedId === sale.id
            return (
              <Fragment key={sale.id}>
                <tr className={TR}>
                  <td className={`${TD} tabular-nums`}>{formatIsoDate(sale.sale_date)}</td>
                  <td className={TD_NUMBER}>{formatNumber(sale.item_count)}</td>
                  <td className={`${TD_NUMBER} font-semibold text-ink-900`}>
                    {formatMoney(sale.total)}
                  </td>
                  <td className={`${TD_NUMBER} whitespace-nowrap`}>
                    <button
                      type="button"
                      onClick={() => handleToggle(sale.id)}
                      aria-expanded={isOpen}
                      className={ROW_ACTION_DEFAULT}
                    >
                      {isOpen ? 'Ocultar detalle' : 'Ver detalle'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onCancel(sale)}
                      disabled={disabled}
                      className={`${ROW_ACTION_DANGER} -mr-2 ml-1`}
                    >
                      Anular
                    </button>
                  </td>
                </tr>
                {isOpen && (
                  <tr>
                    <td colSpan={4} className="pb-4">
                      <div className="rounded-lg bg-ink-100 px-4 py-3">
                        <SaleDetail
                          items={itemsBySale[sale.id]}
                          loading={loadingItemsFor === sale.id}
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

export default SalesHistoryTable
