import { useCallback, useEffect, useState } from 'react'
import * as movementService from '../services/movementService'

const typeLabel = { ENTRY: 'Entrada', EXIT: 'Salida' }

export function useMovements() {
  const [movements, setMovements] = useState([])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  const loadHistory = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await movementService.getAll()
    if (result.success) {
      setMovements(result.data)
    } else {
      setError(result.message)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const registerEntry = useCallback(
    async (productId, quantity) => {
      setSubmitting(true)
      setError(null)
      setSuccessMessage(null)
      const result = await movementService.registerEntry(productId, quantity)
      setSubmitting(false)

      if (result.success) {
        const { product, movement } = result.data
        setSuccessMessage(
          `${typeLabel[movement.type]} registrada: ${movement.quantity} unidad(es) de "${product.name}". Stock resultante: ${product.quantity}.`
        )
        await loadHistory()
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
        setSuccessMessage(
          `${typeLabel[movement.type]} registrada: ${movement.quantity} unidad(es) de "${product.name}". Stock resultante: ${product.quantity}.`
        )
        await loadHistory()
        return true
      }
      setError(result.message)
      return false
    },
    [loadHistory]
  )

  return {
    movements,
    loading,
    submitting,
    error,
    successMessage,
    registerEntry,
    registerExit,
    refresh: loadHistory
  }
}
