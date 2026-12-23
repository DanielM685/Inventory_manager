import { Fragment, useState } from 'react'

function formatMoney(amount) {
  return amount.toLocaleString('es-CO')
}

function SaleDetail({ items, loading }) {
  if (loading) {
    return <p className="px-4 py-3 text-sm text-ink-500">Cargando detalle...</p>
  }

  if (!items || items.length === 0) {
    return <p className="px-4 py-3 text-sm text-ink-500">Sin líneas para mostrar.</p>
  }

  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-ink-200 text-left text-xs text-ink-500">
          <th className="py-2 pl-4 pr-4 font-medium">Producto</th>
          <th className="py-2 pl-4 pr-0 text-right font-medium">Cantidad</th>
          <th className="py-2 pl-4 pr-0 text-right font-medium">Precio unitario</th>
          <th className="py-2 pl-4 pr-4 text-right font-medium">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.id} className="border-b border-ink-200/70 last:border-0">
            <td className="py-2 pl-4 pr-4 text-ink-700">{item.product_name}</td>
            <td className="py-2 pl-4 pr-0 text-right tabular-nums text-ink-600">{item.quantity}</td>
            <td className="py-2 pl-4 pr-0 text-right tabular-nums text-ink-600">
              ${formatMoney(item.unit_price)}
            </td>
            <td className="py-2 pl-4 pr-4 text-right font-medium tabular-nums text-ink-800">
              ${formatMoney(item.unit_price * item.quantity)}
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
    return (
      <p className="rounded-xl border border-dashed border-ink-200 px-4 py-6 text-center text-sm text-ink-500">
        No hay ventas registradas todavía.
      </p>
    )
  }

  function handleToggle(saleId) {
    const next = expandedId === saleId ? null : saleId
    setExpandedId(next)
    if (next !== null) onToggleDetail(next)
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-ink-200 text-left text-xs text-ink-500">
            <th className="py-2 pr-4 font-medium">Fecha</th>
            <th className="py-2 pl-4 pr-0 text-right font-medium">Productos</th>
            <th className="py-2 pl-4 pr-0 text-right font-medium">Total</th>
            <th className="py-2 pl-4 pr-0"></th>
          </tr>
        </thead>
        <tbody>
          {sales.map((sale) => (
            <Fragment key={sale.id}>
              <tr className="border-b border-ink-100 transition-colors hover:bg-ink-50">
                <td className="py-2.5 pr-4 tabular-nums text-ink-700">{sale.sale_date}</td>
                <td className="py-2.5 pl-4 pr-0 text-right tabular-nums text-ink-600">
                  {sale.item_count}
                </td>
                <td className="py-2.5 pl-4 pr-0 text-right font-medium tabular-nums text-ink-900">
                  ${formatMoney(sale.total)}
                </td>
                <td className="py-2.5 pl-4 pr-0 text-right whitespace-nowrap">
                  <button
                    onClick={() => handleToggle(sale.id)}
                    className="mr-3 rounded text-ink-600 transition-colors hover:text-ink-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink-300"
                  >
                    {expandedId === sale.id ? 'Ocultar detalle' : 'Ver detalle'}
                  </button>
                  <button
                    onClick={() => onCancel(sale)}
                    disabled={disabled}
                    className="rounded text-brick-600 transition-colors hover:text-brick-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brick-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Anular
                  </button>
                </td>
              </tr>
              {expandedId === sale.id && (
                <tr className="border-b border-ink-100 bg-ink-50/80">
                  <td colSpan={4} className="px-0 py-1">
                    <SaleDetail
                      items={itemsBySale[sale.id]}
                      loading={loadingItemsFor === sale.id}
                    />
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default SalesHistoryTable
