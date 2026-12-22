import { useCallback, useEffect, useState } from 'react'
import * as dashboardService from '../services/dashboardService'
import * as salesService from '../services/salesService'
import { todayIso } from '../utils/date'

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

  const load = useCallback(() => {
    const today = todayIso()
    return Promise.all([
      dashboardService.getSummary(),
      dashboardService.getLowStockProducts(),
      dashboardService.getRecentMovements(),
      salesService.getSummary({ from: today, to: today }),
      salesService.getSummary({})
    ]).then(([summaryResult, lowStockResult, recentResult, todaySalesResult, totalSalesResult]) => {
      const firstError =
        (!summaryResult.success && summaryResult.message) ||
        (!todaySalesResult.success && todaySalesResult.message) ||
        (!totalSalesResult.success && totalSalesResult.message) ||
        (!lowStockResult.success && lowStockResult.message) ||
        (!recentResult.success && recentResult.message) ||
        null

      return {
        summaryResult,
        lowStockResult,
        recentResult,
        todaySalesResult,
        totalSalesResult,
        firstError
      }
    })
  }, [])

  const applyResult = useCallback((result) => {
    const {
      summaryResult,
      lowStockResult,
      recentResult,
      todaySalesResult,
      totalSalesResult,
      firstError
    } = result

    if (summaryResult.success && todaySalesResult.success && totalSalesResult.success) {
      setSummary({
        ...summaryResult.data,
        todayRevenue: todaySalesResult.data.revenue,
        totalProfit: totalSalesResult.data.profit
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
    load().then((result) => {
      applyResult(result)
    })
  }, [load, applyResult])

  useEffect(() => {
    let active = true
    load().then((result) => {
      if (!active) return
      applyResult(result)
    })
    return () => {
      active = false
    }
  }, [load, applyResult])

  return { summary, lowStockProducts, recentMovements, loading, error, refresh }
}
