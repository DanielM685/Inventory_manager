import { useId, useRef, useState } from 'react'
import SupplyLines from './SupplyLines'
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  FIELD,
  HINT,
  LABEL,
  PANEL,
  SECTION_TITLE
} from './styles'
import { useToday } from '../hooks/useToday'
import { formatMoney } from '../utils/format'
import { linesCost, linesFromItems, toSupplyItems } from '../utils/supplyLines'
import { nameKey } from '../utils/text'

function findMatchingTemplate(templates, rawName) {
  const key = nameKey(rawName)
  if (!key) return null
  return templates.find((template) => (template.name_key || nameKey(template.name)) === key) ?? null
}

function parseNonNegativeInteger(value) {
  const trimmed = String(value ?? '').trim()
  if (!/^\d+$/.test(trimmed)) return null
  return Number(trimmed)
}

function parseSubmitPrice(value) {
  const trimmed = String(value ?? '').trim()
  if (trimmed === '') return ''
  if (/^-?\d+$/.test(trimmed)) return Number(trimmed)
  return trimmed
}

// Formulario de registro de procedimientos (PROCEDIMIENTOS_SPEC.md 5 y 8.2).
// La carga automatica de frecuentes se resuelve en los manejadores de eventos,
// sin efectos que sobreescriban estado del usuario.
function ProcedureForm({ products = [], templates = [], submitting = false, onSubmit }) {
  const [name, setName] = useState('')
  // Solo se guarda la fecha elegida a mano; sin ella, el campo sigue a hoy.
  const [chosenDate, setChosenDate] = useState(null)
  const [price, setPrice] = useState('')
  const [lines, setLines] = useState([])
  const [saveAsTemplate, setSaveAsTemplate] = useState(false)
  const [userEdited, setUserEdited] = useState(false)
  const [autoLoadedTemplateId, setAutoLoadedTemplateId] = useState(null)
  const submittingRef = useRef(false)
  const today = useToday()
  const procedureDate = chosenDate ?? today

  const formHeadingId = useId()
  const nameInputId = useId()
  const dateInputId = useId()
  const priceInputId = useId()
  const courtesyHintId = useId()
  const templatesListId = useId()

  const normalizedKey = nameKey(name)
  const matchedTemplate = findMatchingTemplate(templates, name)
  const canSaveAsTemplate = normalizedKey.length > 0 && !matchedTemplate
  const showLoadDefaultsButton = Boolean(
    matchedTemplate && autoLoadedTemplateId !== matchedTemplate.id
  )

  const parsedPrice = parseNonNegativeInteger(price)
  const isCourtesy = parsedPrice === 0
  const suppliesCost = linesCost(lines, products)
  const estimatedProfit = parsedPrice === null ? null : parsedPrice - suppliesCost

  function handleNameChange(nextName) {
    setName(nextName)
    const nextMatch = findMatchingTemplate(templates, nextName)

    if (nextMatch) {
      setSaveAsTemplate(false)
    }

    if (!userEdited) {
      if (nextMatch) {
        if (nextMatch.id !== autoLoadedTemplateId) {
          setLines(linesFromItems(nextMatch.items))
          setPrice(
            nextMatch.suggested_price !== null && nextMatch.suggested_price !== undefined
              ? String(nextMatch.suggested_price)
              : ''
          )
          setAutoLoadedTemplateId(nextMatch.id)
        }
      } else if (autoLoadedTemplateId !== null) {
        setLines([])
        setPrice('')
        setAutoLoadedTemplateId(null)
      }
    }
  }

  function handlePriceChange(nextPrice) {
    setPrice(nextPrice)
    setUserEdited(true)
    setAutoLoadedTemplateId(null)
  }

  function handleLinesChange(nextLines) {
    setLines(nextLines)
    setUserEdited(true)
    setAutoLoadedTemplateId(null)
  }

  function handleLoadTemplateDefaults() {
    if (!matchedTemplate) return
    setLines(linesFromItems(matchedTemplate.items))
    if (matchedTemplate.suggested_price !== null && matchedTemplate.suggested_price !== undefined) {
      setPrice(String(matchedTemplate.suggested_price))
    }
    setUserEdited(true)
    setAutoLoadedTemplateId(matchedTemplate.id)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting || submittingRef.current) return

    submittingRef.current = true
    try {
      const success = await onSubmit({
        name,
        procedure_date: procedureDate,
        price: parseSubmitPrice(price),
        items: toSupplyItems(lines),
        save_as_template: canSaveAsTemplate && saveAsTemplate
      })

      if (success) {
        setName('')
        setChosenDate(null)
        setPrice('')
        setLines([])
        setSaveAsTemplate(false)
        setUserEdited(false)
        setAutoLoadedTemplateId(null)
      }
    } finally {
      submittingRef.current = false
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-labelledby={formHeadingId} className={PANEL}>
      <h2 id={formHeadingId} className={SECTION_TITLE}>
        Registrar procedimiento
      </h2>

      <div className="mt-5 grid grid-cols-1 gap-4 min-[760px]:grid-cols-[minmax(0,1fr)_172px_172px]">
        <label htmlFor={nameInputId} className={LABEL}>
          Procedimiento
          <input
            id={nameInputId}
            type="text"
            list={templatesListId}
            maxLength={80}
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="Nombre del procedimiento"
            className={FIELD}
            disabled={submitting}
            aria-required="true"
            autoComplete="off"
          />
          <datalist id={templatesListId}>
            {templates.map((template) => (
              <option key={template.id} value={template.name} />
            ))}
          </datalist>
        </label>

        <label htmlFor={dateInputId} className={LABEL}>
          Fecha
          <input
            id={dateInputId}
            type="date"
            value={procedureDate}
            onChange={(e) => setChosenDate(e.target.value)}
            className={FIELD}
            disabled={submitting}
            aria-required="true"
          />
        </label>

        <label htmlFor={priceInputId} className={LABEL}>
          Precio cobrado
          <input
            id={priceInputId}
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            value={price}
            onChange={(e) => handlePriceChange(e.target.value)}
            className={`${FIELD} text-right`}
            disabled={submitting}
            aria-required="true"
            aria-describedby={isCourtesy ? courtesyHintId : undefined}
          />
        </label>
      </div>

      {isCourtesy && (
        <p id={courtesyHintId} role="status" className="mt-3 text-sm font-medium text-ink-600">
          Se registrará como cortesía: descuenta insumos y no suma ingresos.
        </p>
      )}

      {showLoadDefaultsButton && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className={HINT}>&quot;{matchedTemplate.name}&quot; es un procedimiento frecuente.</p>
          <button
            type="button"
            onClick={handleLoadTemplateDefaults}
            disabled={submitting}
            className={BUTTON_SECONDARY}
          >
            Cargar insumos habituales
          </button>
        </div>
      )}

      {canSaveAsTemplate && (
        <label className="mt-3 inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink-700">
          <input
            type="checkbox"
            checked={saveAsTemplate}
            onChange={(e) => setSaveAsTemplate(e.target.checked)}
            disabled={submitting}
            className="h-4 w-4 rounded border-ink-400 accent-brown-600"
          />
          Guardar como procedimiento frecuente
        </label>
      )}

      <div className="mt-5 border-t border-ink-300 pt-4">
        <h3 className="mb-3 text-sm font-semibold text-ink-800">Insumos usados</h3>
        <SupplyLines
          products={products}
          lines={lines}
          onChange={handleLinesChange}
          disabled={submitting}
          showStock
          showCost
        />
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-t border-ink-300 pt-4">
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          <div>
            <p className={HINT}>Costo de insumos</p>
            <p className="text-lg font-semibold tabular-nums text-ink-900">
              {formatMoney(suppliesCost)}
            </p>
          </div>
          <div>
            <p className={HINT}>Ganancia estimada</p>
            <p
              className={`text-lg font-semibold tabular-nums ${
                estimatedProfit !== null && estimatedProfit < 0 ? 'text-brick-600' : 'text-ink-900'
              }`}
            >
              {estimatedProfit === null ? '—' : formatMoney(estimatedProfit)}
            </p>
            <p className={HINT}>No incluye honorarios ni otros gastos.</p>
          </div>
        </div>

        <button type="submit" disabled={submitting} className={BUTTON_PRIMARY}>
          {submitting ? 'Guardando...' : 'Guardar procedimiento'}
        </button>
      </div>
    </form>
  )
}

export default ProcedureForm
