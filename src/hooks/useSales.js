import { useCallback, useEffect, useState } from 'react'
import * as salesService from '../services/salesService'

export function useSales() {
  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)
  const [itemsBySale, setItemsBySale] = useState({})
  const [loadingItemsFor, setLoadingItemsFor] = useState(null)

  const loadSales = useCallback(async () => {
    setLoading(true)
    setError(null)
    const result = await salesService.getAll()
    if (result.success) {
      setSales(result.data)
    } else {
      setError(result.message)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true
    salesService.getAll().then((result) => {
      if (!active) return
      if (result.success) {
        setSales(result.data)
      } else {
        setError(result.message)
      }
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  const createSale = useCallback(
    async (payload) => {
      setSubmitting(true)
      setError(null)
      setSuccessMessage(null)
      const result = await salesService.create(payload)
      setSubmitting(false)

      if (result.success) {
        const itemCount = result.data.items.length
        const total = result.data.items.reduce(
          (sum, item) => sum + item.unit_price * item.quantity,
          0
        )
        setSuccessMessage(
          `Venta registrada: ${itemCount} producto(s) por un total de $${total.toLocaleString('es-CO')}.`
        )
        await loadSales()
        return true
      }
      setError(result.message)
      return false
    },
    [loadSales]
  )

  const cancelSale = useCallback(
    async (saleId) => {
      setSubmitting(true)
      setError(null)
      setSuccessMessage(null)
      const result = await salesService.cancel(saleId)
      setSubmitting(false)

      if (result.success) {
        setSuccessMessage('Venta anulada correctamente. El stock fue restaurado.')
        await loadSales()
        return true
      }
      setError(result.message)
      return false
    },
    [loadSales]
  )

  const loadSaleItems = useCallback(
    async (saleId) => {
      if (itemsBySale[saleId]) return
      setLoadingItemsFor(saleId)
      const result = await salesService.getItems(saleId)
      if (result.success) {
        setItemsBySale((prev) => ({ ...prev, [saleId]: result.data }))
      } else {
        setError(result.message)
      }
      setLoadingItemsFor(null)
    },
    [itemsBySale]
  )

  return {
    sales,
    loading,
    submitting,
    error,
    successMessage,
    createSale,
    cancelSale,
    itemsBySale,
    loadingItemsFor,
    loadSaleItems,
    refresh: loadSales
  }
}
