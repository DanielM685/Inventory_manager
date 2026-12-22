import { useCallback, useEffect, useState } from 'react'
import * as salesService from '../services/salesService'

const emptySummary = { sales_count: 0, revenue: 0, cost: 0, profit: 0 }

// from/to vacios = sin limite de fecha (ver VENTAS_SPEC.md seccion 5).
export function useSalesReports() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [metric, setMetric] = useState('quantity')
  const [summary, setSummary] = useState(emptySummary)
  const [topProducts, setTopProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const filters = { from: from || undefined, to: to || undefined }

    const [summaryResult, topResult] = await Promise.all([
      salesService.getSummary(filters),
      salesService.getTopProducts({ ...filters, metric })
    ])

    if (summaryResult.success) {
      setSummary(summaryResult.data)
    } else {
      setError(summaryResult.message)
    }

    if (topResult.success) {
      setTopProducts(topResult.data)
    } else {
      setError(topResult.message)
    }

    setLoading(false)
  }, [from, to, metric])

  useEffect(() => {
    let active = true
    const filters = { from: from || undefined, to: to || undefined }

    Promise.all([
      salesService.getSummary(filters),
      salesService.getTopProducts({ ...filters, metric })
    ]).then(([summaryResult, topResult]) => {
      if (!active) return
      if (summaryResult.success) {
        setSummary(summaryResult.data)
      }

      if (topResult.success) {
        setTopProducts(topResult.data)
      }

      setError(
        !topResult.success
          ? topResult.message
          : !summaryResult.success
            ? summaryResult.message
            : null
      )
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [from, to, metric])

  return {
    from,
    setFrom,
    to,
    setTo,
    metric,
    setMetric,
    summary,
    topProducts,
    loading,
    error,
    refresh: load
  }
}
