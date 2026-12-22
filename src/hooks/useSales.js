import { useCallback, useEffect, useState } from 'react'
import * as salesService from '../services/salesService'

export const SALES_PAGE_SIZE = 50

export function useSales() {
  const [sales, setSales] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)
  const [itemsBySale, setItemsBySale] = useState({})
  const [loadingItemsFor, setLoadingItemsFor] = useState(null)

  // Recarga la pagina actual (los cambios de pagina y las recargas pasan por este efecto).
  useEffect(() => {
    let active = true
    salesService
      .getPage({ limit: SALES_PAGE_SIZE, offset: (page - 1) * SALES_PAGE_SIZE })
      .then((result) => {
        if (!active) return
        if (!result.success) {
          setError(result.message)
          setLoading(false)
          return
        }
        const lastPage = Math.max(1, Math.ceil(result.data.total / SALES_PAGE_SIZE))
        if (page > lastPage) {
          // La pagina quedo vacia (p. ej. se anulo su ultima venta): volver a la anterior.
          setPage(lastPage)
          return
        }
        setSales(result.data.items)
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

  // Recarga la pagina actual; con goFirst vuelve a la primera (lo mas reciente).
  const loadSales = useCallback((goFirst = false) => {
    setLoading(true)
    setError(null)
    if (goFirst) setPage(1)
    setReloadKey((key) => key + 1)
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
        loadSales(true)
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
        loadSales()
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

  const totalPages = Math.max(1, Math.ceil(total / SALES_PAGE_SIZE))

  return {
    sales,
    total,
    page,
    pageSize: SALES_PAGE_SIZE,
    totalPages,
    goToPage,
    loading,
    submitting,
    error,
    successMessage,
    createSale,
    cancelSale,
    itemsBySale,
    loadingItemsFor,
    loadSaleItems,
    refresh: () => loadSales()
  }
}
