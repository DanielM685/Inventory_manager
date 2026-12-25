import { EMPTY, FIELD, LABEL, ROW_ACTION_DANGER, ROW_ACTION_DEFAULT, SELECT } from './styles'
import { formatMoney, formatQuantity } from '../utils/format'
import { emptySupplyLine } from '../utils/supplyLines'

function parsePositiveInteger(value) {
  const trimmed = String(value ?? '').trim()
  if (!/^\d+$/.test(trimmed)) return null
  const parsed = Number(trimmed)
  return parsed > 0 ? parsed : null
}

// Editor controlado de lineas de insumos (contrato C16 de ROADMAP.md,
// PROCEDIMIENTOS_SPEC.md 5.2, 8.2 y 8.4). No guarda copia propia de las lineas:
// siempre notifica los cambios a traves de onChange.
function SupplyLines({
  products = [],
  lines = [],
  onChange,
  disabled = false,
  showStock = false,
  showCost = false
}) {
  const productById = new Map(products.map((product) => [String(product.id), product]))

  function updateLine(index, field, value) {
    onChange(lines.map((line, i) => (i === index ? { ...line, [field]: value } : line)))
  }

  function addLine() {
    onChange([...lines, emptySupplyLine()])
  }

  function removeLine(index) {
    onChange(lines.filter((_, i) => i !== index))
  }

  const hasUnitColumn = products.some((product) => product.unit && product.unit !== 'unidad')
  const gridCols = showCost
    ? hasUnitColumn
      ? 'min-[760px]:grid-cols-[minmax(0,1fr)_144px_112px_64px]'
      : 'min-[760px]:grid-cols-[minmax(0,1fr)_112px_112px_64px]'
    : hasUnitColumn
      ? 'min-[760px]:grid-cols-[minmax(0,1fr)_144px_64px]'
      : 'min-[760px]:grid-cols-[minmax(0,1fr)_112px_64px]'

  return (
    <div className="flex flex-col gap-3">
      {lines.length === 0 ? (
        <p className={EMPTY}>Sin insumos. Agrégalos si el procedimiento gastó productos.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {lines.map((line, index) => {
            const lineNumber = index + 1
            const currentProductId = String(line.product_id ?? '')
            const selectedProduct = currentProductId ? productById.get(currentProductId) : undefined
            const isMissingProduct = Boolean(currentProductId && !selectedProduct)

            const usedByOtherLines = new Set(
              lines
                .filter((_, i) => i !== index)
                .map((other) => String(other.product_id ?? ''))
                .filter(Boolean)
            )
            const availableProducts = products.filter(
              (product) => !usedByOtherLines.has(String(product.id))
            )

            const parsedQuantity = parsePositiveInteger(line.quantity)
            const unitLabel =
              selectedProduct?.unit && selectedProduct.unit !== 'unidad'
                ? selectedProduct.unit
                : null
            const lineCost =
              showCost &&
              selectedProduct &&
              parsedQuantity !== null &&
              typeof selectedProduct.cost_price === 'number' &&
              Number.isFinite(selectedProduct.cost_price)
                ? parsedQuantity * selectedProduct.cost_price
                : null

            const hasStockWarning =
              showStock &&
              selectedProduct &&
              parsedQuantity !== null &&
              parsedQuantity > selectedProduct.quantity
            const hasCostWarning = showCost && selectedProduct && selectedProduct.cost_price === 0

            const productInputId = `${line.key}-product`
            const quantityInputId = `${line.key}-quantity`
            const stockWarningId = `${line.key}-stock-warning`
            const costWarningId = `${line.key}-cost-warning`

            // En ventanas anchas las etiquetas visibles de la primera fila sirven de encabezado;
            // el numero queda siempre accesible para lectores de pantalla.
            const caption = index > 0 ? 'min-[760px]:sr-only' : ''
            const numberClass = index === 0 ? 'min-[760px]:sr-only' : ''

            const removeLabel = selectedProduct
              ? `Quitar ${selectedProduct.name}`
              : `Quitar insumo ${lineNumber}`

            return (
              <div
                key={line.key}
                className="flex flex-col gap-1.5 border-b border-ink-300 pb-4 last:border-b-0 last:pb-0 min-[760px]:border-0 min-[760px]:pb-0"
              >
                <div className={`grid grid-cols-2 items-end gap-x-4 gap-y-3 ${gridCols}`}>
                  <label
                    htmlFor={productInputId}
                    className={`${LABEL} col-span-2 min-[760px]:col-span-1`}
                  >
                    <span className={caption}>
                      Insumo<span className={numberClass}> {lineNumber}</span>
                    </span>
                    <select
                      id={productInputId}
                      value={currentProductId}
                      onChange={(e) => updateLine(index, 'product_id', e.target.value)}
                      className={SELECT}
                      disabled={disabled}
                      aria-describedby={hasCostWarning ? costWarningId : undefined}
                    >
                      <option value="">
                        {products.length === 0
                          ? 'No hay productos registrados'
                          : 'Selecciona un producto'}
                      </option>
                      {isMissingProduct && (
                        <option value={currentProductId}>
                          Producto no disponible (#{currentProductId})
                        </option>
                      )}
                      {availableProducts.map((product) => (
                        <option key={product.id} value={String(product.id)}>
                          {showStock
                            ? `${product.name} (${formatQuantity(product.quantity, product.unit)} en stock)`
                            : product.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label htmlFor={quantityInputId} className={LABEL}>
                    <span className={caption}>
                      Cantidad<span className={numberClass}> {lineNumber}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        id={quantityInputId}
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={line.quantity}
                        onChange={(e) => updateLine(index, 'quantity', e.target.value)}
                        className={`${FIELD} text-right`}
                        disabled={disabled}
                        aria-describedby={hasStockWarning ? stockWarningId : undefined}
                      />
                      {hasUnitColumn && (
                        <span
                          className="w-7 shrink-0 text-sm font-medium text-ink-600"
                          aria-hidden={!unitLabel}
                        >
                          {unitLabel ?? ''}
                        </span>
                      )}
                    </div>
                  </label>

                  {showCost && (
                    <div className="flex flex-col gap-1.5">
                      <span
                        className={`${caption} text-sm font-medium text-ink-700 min-[760px]:text-right`}
                      >
                        Costo<span className={numberClass}> {lineNumber}</span>
                      </span>
                      <p className="flex h-[42px] items-center text-[15px] font-semibold tabular-nums text-ink-900 min-[760px]:justify-end">
                        {lineCost === null ? '—' : formatMoney(lineCost)}
                      </p>
                    </div>
                  )}

                  <div className="flex h-[42px] items-center justify-end">
                    <button
                      type="button"
                      onClick={() => removeLine(index)}
                      disabled={disabled}
                      className={ROW_ACTION_DANGER}
                      aria-label={removeLabel}
                    >
                      Quitar
                    </button>
                  </div>
                </div>

                {(hasStockWarning || hasCostWarning) && (
                  <div className="flex flex-col gap-1 pt-0.5 text-sm">
                    {hasStockWarning && (
                      <p id={stockWarningId} className="font-medium text-brick-600">
                        Stock insuficiente: disponible{' '}
                        {formatQuantity(selectedProduct.quantity, selectedProduct.unit)}, solicitado{' '}
                        {formatQuantity(parsedQuantity, selectedProduct.unit)}.
                      </p>
                    )}
                    {hasCostWarning && (
                      <p id={costWarningId} className="font-medium text-ochre-700">
                        Sin costo de compra: la ganancia se verá más alta de lo real.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={addLine}
          disabled={disabled}
          className={`${ROW_ACTION_DEFAULT} -ml-2`}
        >
          + Agregar insumo
        </button>
      </div>
    </div>
  )
}

export default SupplyLines
