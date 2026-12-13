import { useCallback, useEffect, useState } from 'react'
import * as dashboardService from '../services/dashboardService'
import * as salesService from '../services/salesService'

const emptySummary = {
  totalProducts: 0,
  lowStockCount: 0,
  recentMovementsCount: 0,
  todayRevenue: 0,
  totalProfit: 0
}

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

export function useDashboard() {
  const [summary, setSummary] = useState(emptySummary)
  const [lowStockProducts, setLowStockProducts] = useState([])
  const [recentMovements, setRecentMovements] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)

    const today = todayIso()
    const [summaryResult, lowStockResult, recentResult, todaySalesResult, totalSalesResult] =
      await Promise.all([
        dashboardService.getSummary(),
        dashboardService.getLowStockProducts(),
        dashboardService.getRecentMovements(),
        salesService.getSummary({ from: today, to: today }),
        salesService.getSummary({})
      ])

    if (summaryResult.success && todaySalesResult.success && totalSalesResult.success) {
      setSummary({
        ...summaryResult.data,
        todayRevenue: todaySalesResult.data.revenue,
        totalProfit: totalSalesResult.data.profit
      })
    } else {
      setError(summaryResult.message || todaySalesResult.message || totalSalesResult.message)
    }

    if (lowStockResult.success) {
      setLowStockProducts(lowStockResult.data)
    } else {
      setError(lowStockResult.message)
    }

    if (recentResult.success) {
      setRecentMovements(recentResult.data)
    } else {
      setError(recentResult.message)
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return { summary, lowStockProducts, recentMovements, loading, error, refresh: load }
}
