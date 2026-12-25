import { useCallback, useEffect, useState } from 'react'
import * as dashboardService from '../services/dashboardService'
import * as reportsService from '../services/reportsService'
import { useToday } from './useToday'

const emptySummary = {
  totalProducts: 0,
  lowStockCount: 0,
  recentMovementsCount: 0,
  todayRevenue: 0,
  totalProfit: 0
}

export function useDashboard() {
  const [summary, setSummary] = useState(emptySummary)
  const [lowStockProducts, setLowStockProducts] = useState([])
  const [recentMovements, setRecentMovements] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const today = useToday()

  const load = useCallback(() => {
    return Promise.all([
      dashboardService.getSummary(),
      dashboardService.getLowStockProducts(),
      dashboardService.getRecentMovements(),
      reportsService.getSummary({ from: today, to: today }),
      reportsService.getSummary({})
    ]).then(
      ([summaryResult, lowStockResult, recentResult, todayReportResult, totalReportResult]) => {
        const firstError =
          (!summaryResult.success && summaryResult.message) ||
          (!todayReportResult.success && todayReportResult.message) ||
          (!totalReportResult.success && totalReportResult.message) ||
          (!lowStockResult.success && lowStockResult.message) ||
          (!recentResult.success && recentResult.message) ||
          null

        return {
          summaryResult,
          lowStockResult,
          recentResult,
          todayReportResult,
          totalReportResult,
          firstError
        }
      }
    )
  }, [today])

  const applyResult = useCallback((result) => {
    const {
      summaryResult,
      lowStockResult,
      recentResult,
      todayReportResult,
      totalReportResult,
      firstError
    } = result

    if (summaryResult.success && todayReportResult.success && totalReportResult.success) {
      setSummary({
        ...summaryResult.data,
        todayRevenue: todayReportResult.data.total.revenue,
        totalProfit: totalReportResult.data.total.profit
      })
    }

    if (lowStockResult.success) {
      setLowStockProducts(lowStockResult.data)
    }

    if (recentResult.success) {
      setRecentMovements(recentResult.data)
    }

    setError(firstError)
    setLoading(false)
  }, [])

  const refresh = useCallback(() => {
    setLoading(true)
    setError(null)
    setReloadKey((key) => key + 1)
  }, [])

  // Carga inicial, reintentos y cambio de dia: una respuesta anterior se descarta.
  useEffect(() => {
    let active = true
    load().then((result) => {
      if (!active) return
      applyResult(result)
    })
    return () => {
      active = false
    }
  }, [load, applyResult, reloadKey])

  return { summary, lowStockProducts, recentMovements, loading, error, refresh }
}
