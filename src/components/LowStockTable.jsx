import { useState } from 'react'
import { formatQuantity } from '../utils/format'

const COLLAPSED_COUNT = 8

// Fraccion de la cantidad minima que hay disponible. Con minimo 0 el producto
// solo entra en esta lista si esta agotado, asi que la fraccion es 0.
function stockRatio({ quantity, minimum_quantity: minimum }) {
  if (quantity <= 0 || minimum <= 0) return 0
  return Math.min(quantity / minimum, 1)
}

function LowStockItem({ product }) {
  const isOut = product.quantity <= 0
  const ratio = stockRatio(product)
  const isAtMinimum = ratio === 1
  // Por pequeña que sea, una existencia real siempre deja un tramo visible.
  const filled = Math.max(ratio * 100, 2)

  return (
    <li>
      <div className="flex items-baseline justify-between gap-4">
        <span className="min-w-0 break-words font-semibold text-ink-900">{product.name}</span>
        <span className="shrink-0 text-sm tabular-nums text-ink-500">
          {isOut && <strong className="font-semibold text-brick-600">Agotado · </strong>}
          {isAtMinimum && 'En el mínimo · '}
          {formatQuantity(product.quantity, product.unit)} de{' '}
          {formatQuantity(product.minimum_quantity, product.unit)}
        </span>
      </div>
      <svg className="mt-1.5 block h-1.5 w-full" aria-hidden="true">
        <line x1="0" x2="100%" y1="3" y2="3" strokeWidth="2" className="stroke-ink-200" />
        {ratio > 0 && (
          <line x1="0" x2={`${filled}%`} y1="3" y2="3" strokeWidth="6" className="stroke-gold" />
        )}
      </svg>
    </li>
  )
}

function LowStockTable({ products }) {
  const [expanded, setExpanded] = useState(false)

  if (products.length === 0) {
    return (
      <p className="text-[15px] text-moss-600">
        Todos los productos están por encima de su cantidad mínima.
      </p>
    )
  }

  // Lo mas urgente primero; en empate se conserva el orden alfabetico recibido.
  const sorted = [...products].sort((a, b) => stockRatio(a) - stockRatio(b))
  const visible = expanded ? sorted : sorted.slice(0, COLLAPSED_COUNT)

  return (
    <>
      <ul className="flex flex-col gap-4 text-[15px]">
        {visible.map((product) => (
          <LowStockItem key={product.id} product={product} />
        ))}
      </ul>
      {sorted.length > COLLAPSED_COUNT && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="mt-5 rounded text-[15px] font-semibold text-brown-600 underline decoration-ink-300 underline-offset-4 transition-colors hover:text-brown-700 hover:decoration-brown-600"
        >
          {expanded ? 'Ver menos' : `Ver los ${sorted.length} productos`}
        </button>
      )}
    </>
  )
}

export default LowStockTable
