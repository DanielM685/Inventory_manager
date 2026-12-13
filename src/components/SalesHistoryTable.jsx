import { Fragment, useState } from 'react'

function formatMoney(amount) {
  return amount.toLocaleString('es-CO')
}

function SaleDetail({ items, loading }) {
  if (loading) {
    return <p className="px-4 py-3 text-sm text-slate-500">Cargando detalle...</p>
  }

  if (!items || items.length === 0) {
    return <p className="px-4 py-3 text-sm text-slate-500">Sin líneas para mostrar.</p>
  }

  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="text-left text-slate-500">
          <th className="py-1 pr-4">Producto</th>
          <th className="py-1 pr-4">Cantidad</th>
          <th className="py-1 pr-4">Precio unitario</th>
          <th className="py-1 pr-4">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id}>
            <td className="py-1 pr-4 text-slate-700">{item.product_name}</td>
            <td className="py-1 pr-4 text-slate-600">{item.quantity}</td>
            <td className="py-1 pr-4 text-slate-600">${formatMoney(item.unit_price)}</td>
            <td className="py-1 pr-4 text-slate-600">
              ${formatMoney(item.unit_price * item.quantity)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function SalesHistoryTable({ sales, disabled, itemsBySale, loadingItemsFor, onToggleDetail, onCancel }) {
  const [expandedId, setExpandedId] = useState(null)

  if (sales.length === 0) {
    return <p className="text-sm text-slate-500">No hay ventas registradas todavía.</p>
  }

  function handleToggle(saleId) {
    const next = expandedId === saleId ? null : saleId
    setExpandedId(next)
    if (next !== null) onToggleDetail(next)
  }

  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-slate-200 text-left text-slate-500">
          <th className="py-2 pr-4">Fecha</th>
          <th className="py-2 pr-4">Productos</th>
          <th className="py-2 pr-4">Total</th>
          <th className="py-2 pr-4"></th>
        </tr>
      </thead>
      <tbody>
        {sales.map((sale) => (
          <Fragment key={sale.id}>
            <tr className="border-b border-slate-100">
              <td className="py-2 pr-4 text-slate-700">{sale.sale_date}</td>
              <td className="py-2 pr-4 text-slate-600">{sale.item_count}</td>
              <td className="py-2 pr-4 font-medium text-slate-800">${formatMoney(sale.total)}</td>
              <td className="py-2 pr-4 text-right whitespace-nowrap">
                <button
                  onClick={() => handleToggle(sale.id)}
                  className="mr-3 text-slate-600 hover:text-slate-900"
                >
                  {expandedId === sale.id ? 'Ocultar detalle' : 'Ver detalle'}
                </button>
                <button
                  onClick={() => onCancel(sale)}
                  disabled={disabled}
                  className="text-red-600 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Anular
                </button>
              </td>
            </tr>
            {expandedId === sale.id && (
              <tr className="border-b border-slate-100 bg-slate-50">
                <td colSpan={4} className="px-0">
                  <SaleDetail items={itemsBySale[sale.id]} loading={loadingItemsFor === sale.id} />
                </td>
              </tr>
            )}
          </Fragment>
        ))}
      </tbody>
    </table>
  )
}

export default SalesHistoryTable
