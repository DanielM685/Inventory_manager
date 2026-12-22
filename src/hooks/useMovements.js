import { useCallback, useEffect, useState } from 'react'
import * as movementService from '../services/movementService'

const typeLabel = { ENTRY: 'Entrada', EXIT: 'Salida' }

export function useMovements() {
  const [movements, setMovements] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  const applyResult = useCallback((result) => {
    if (result.success) {
      setMovements(result.data)
    } else {
      setError(result.message)
    }
    setLoading(false)
  }, [])

  const loadHistory = useCallback(() => {
    setLoading(true)
    setError(null)
    return movementService.getAll().then(applyResult)
  }, [applyResult])

  useEffect(() => {
    let active = true
    movementService.getAll().then((result) => {
      if (!active) return
      applyResult(result)
    })
    return () => {
      active = false
    }
  }, [applyResult])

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
