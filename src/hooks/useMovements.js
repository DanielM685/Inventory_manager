import { useCallback, useEffect, useState } from 'react'
import * as movementService from '../services/movementService'
import { formatQuantity } from '../utils/format'

const typeLabel = { ENTRY: 'Entrada', EXIT: 'Salida' }
export const MOVEMENTS_PAGE_SIZE = 50

function quantityWithUnit(quantity, unit) {
  const formatted = formatQuantity(quantity, unit)
  if (unit === 'mL') return formatted
  return `${formatted} ${quantity === 1 ? 'unidad' : 'unidades'}`
}

function successMessageFor(movement, product) {
  return `${typeLabel[movement.type]} registrada: ${quantityWithUnit(movement.quantity, product.unit)} de "${product.name}". Stock resultante: ${quantityWithUnit(product.quantity, product.unit)}.`
}

export function useMovements() {
  const [movements, setMovements] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  // Recarga la pagina actual (los cambios de pagina y las recargas pasan por este efecto).
  useEffect(() => {
    let active = true
    movementService
      .getPage({ limit: MOVEMENTS_PAGE_SIZE, offset: (page - 1) * MOVEMENTS_PAGE_SIZE })
      .then((result) => {
        if (!active) return
        if (!result.success) {
          setError(result.message)
          setLoading(false)
          return
        }
        const lastPage = Math.max(1, Math.ceil(result.data.total / MOVEMENTS_PAGE_SIZE))
        if (page > lastPage) {
          // La pagina quedo vacia: volver a la ultima que exista (el efecto recarga).
          setPage(lastPage)
          return
        }
        setMovements(result.data.items)
        setTotal(result.data.total)
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [page, reloadKey])

  const goToPage = useCallback((nextPage) => {
    setLoading(true)
    setError(null)
    setPage(nextPage)
  }, [])

  // Tras un cambio de datos, el historial vuelve a la primera pagina (lo mas reciente).
  const loadHistory = useCallback(() => {
    setLoading(true)
    setError(null)
    setPage(1)
    setReloadKey((key) => key + 1)
  }, [])

  const registerEntry = useCallback(
    async (productId, quantity) => {
      setSubmitting(true)
      setError(null)
      setSuccessMessage(null)
      const result = await movementService.registerEntry(productId, quantity)
      setSubmitting(false)

      if (result.success) {
        const { product, movement } = result.data
        setSuccessMessage(successMessageFor(movement, product))
        loadHistory()
        return true
      }
      setError(result.message)
      return false
    },
    [loadHistory]
  )

  const registerExit = useCallback(
    async (productId, quantity) => {
      setSubmitting(true)
      setError(null)
      setSuccessMessage(null)
      const result = await movementService.registerExit(productId, quantity)
      setSubmitting(false)

      if (result.success) {
        const { product, movement } = result.data
        setSuccessMessage(successMessageFor(movement, product))
        loadHistory()
        return true
      }
      setError(result.message)
      return false
    },
    [loadHistory]
  )

  const totalPages = Math.max(1, Math.ceil(total / MOVEMENTS_PAGE_SIZE))

  return {
    movements,
    total,
    page,
    pageSize: MOVEMENTS_PAGE_SIZE,
    totalPages,
    goToPage,
    loading,
    submitting,
    error,
    successMessage,
    registerEntry,
    registerExit,
    refresh: loadHistory
  }
}
