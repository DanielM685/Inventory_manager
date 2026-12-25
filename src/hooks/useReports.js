import { useCallback, useEffect, useRef, useState } from 'react'
import * as reportsService from '../services/reportsService'
import * as proceduresService from '../services/proceduresService'
import * as salesService from '../services/salesService'

export const REPORT_TABLE_LIMIT = 100

// Hook para la vista de Reportes combinados (PROCEDIMIENTOS_SPEC.md 8.5, contratos C7, C11, C13 y C15).
// from/to vacios = sin limite de fecha.
export function useReports() {
  const [from, setFromState] = useState('')
  const [to, setToState] = useState('')

  const [procedureMetric, setProcedureMetricState] = useState('count')
  const [supplyMetric, setSupplyMetricState] = useState('cost')
  const [productMetric, setProductMetricState] = useState('quantity')

  const [summary, setSummary] = useState(null)
  const [topProcedures, setTopProcedures] = useState([])
  const [supplyUsage, setSupplyUsage] = useState([])
  const [topProducts, setTopProducts] = useState([])

  const [loading, setLoading] = useState(true)
  const [loadingProcedures, setLoadingProcedures] = useState(false)
  const [loadingSupplies, setLoadingSupplies] = useState(false)
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [error, setError] = useState(null)

  const rangeRequestRef = useRef(0)
  const procedureRequestRef = useRef(0)
  const supplyRequestRef = useRef(0)
  const productRequestRef = useRef(0)

  const procedureMetricRef = useRef(procedureMetric)
  const supplyMetricRef = useRef(supplyMetric)
  const productMetricRef = useRef(productMetric)

  const clearData = useCallback(() => {
    setSummary(null)
    setTopProcedures([])
    setSupplyUsage([])
    setTopProducts([])
  }, [])

  const invalidateTableRequests = useCallback(() => {
    procedureRequestRef.current += 1
    supplyRequestRef.current += 1
    productRequestRef.current += 1
    setLoadingProcedures(false)
    setLoadingSupplies(false)
    setLoadingProducts(false)
  }, [])

  const loadAll = useCallback(
    async (rangeFrom, rangeTo) => {
      const requestId = ++rangeRequestRef.current
      invalidateTableRequests()

      const filters = {
        from: rangeFrom || undefined,
        to: rangeTo || undefined
      }

      const [summaryResult, topProceduresResult, supplyUsageResult, topProductsResult] =
        await Promise.all([
          reportsService.getSummary(filters),
          proceduresService.getTop({
            ...filters,
            metric: procedureMetricRef.current,
            limit: REPORT_TABLE_LIMIT
          }),
          proceduresService.getSupplyUsage({
            ...filters,
            metric: supplyMetricRef.current,
            limit: REPORT_TABLE_LIMIT
          }),
          salesService.getTopProducts({
            ...filters,
            metric: productMetricRef.current,
            limit: REPORT_TABLE_LIMIT
          })
        ])

      if (requestId !== rangeRequestRef.current) return

      const errorMessage = !summaryResult.success
        ? summaryResult.message
        : !topProceduresResult.success
          ? topProceduresResult.message
          : !supplyUsageResult.success
            ? supplyUsageResult.message
            : !topProductsResult.success
              ? topProductsResult.message
              : null

      if (errorMessage) {
        setError(errorMessage)
        clearData()
      } else {
        setError(null)
        setSummary(summaryResult.data)
        setTopProcedures(topProceduresResult.data)
        setSupplyUsage(supplyUsageResult.data)
        setTopProducts(topProductsResult.data)
      }

      setLoading(false)
    },
    [clearData, invalidateTableRequests]
  )

  useEffect(() => {
    let active = true
    const requestId = ++rangeRequestRef.current
    procedureRequestRef.current += 1
    supplyRequestRef.current += 1
    productRequestRef.current += 1

    const filters = {
      from: from || undefined,
      to: to || undefined
    }

    Promise.all([
      reportsService.getSummary(filters),
      proceduresService.getTop({
        ...filters,
        metric: procedureMetricRef.current,
        limit: REPORT_TABLE_LIMIT
      }),
      proceduresService.getSupplyUsage({
        ...filters,
        metric: supplyMetricRef.current,
        limit: REPORT_TABLE_LIMIT
      }),
      salesService.getTopProducts({
        ...filters,
        metric: productMetricRef.current,
        limit: REPORT_TABLE_LIMIT
      })
    ]).then(([summaryResult, topProceduresResult, supplyUsageResult, topProductsResult]) => {
      if (!active || requestId !== rangeRequestRef.current) return

      const errorMessage = !summaryResult.success
        ? summaryResult.message
        : !topProceduresResult.success
          ? topProceduresResult.message
          : !supplyUsageResult.success
            ? supplyUsageResult.message
            : !topProductsResult.success
              ? topProductsResult.message
              : null

      setLoadingProcedures(false)
      setLoadingSupplies(false)
      setLoadingProducts(false)

      if (errorMessage) {
        setError(errorMessage)
        clearData()
      } else {
        setError(null)
        setSummary(summaryResult.data)
        setTopProcedures(topProceduresResult.data)
        setSupplyUsage(supplyUsageResult.data)
        setTopProducts(topProductsResult.data)
      }

      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [from, to, clearData])

  const setFrom = useCallback((value) => {
    setLoading(true)
    setError(null)
    setFromState(value)
  }, [])

  const setTo = useCallback((value) => {
    setLoading(true)
    setError(null)
    setToState(value)
  }, [])

  const setProcedureMetric = useCallback(
    async (nextMetric) => {
      procedureMetricRef.current = nextMetric
      setProcedureMetricState(nextMetric)

      if (error || loading) return

      const rangeId = rangeRequestRef.current
      const requestId = ++procedureRequestRef.current
      setLoadingProcedures(true)

      const result = await proceduresService.getTop({
        from: from || undefined,
        to: to || undefined,
        metric: nextMetric,
        limit: REPORT_TABLE_LIMIT
      })

      if (rangeId !== rangeRequestRef.current || requestId !== procedureRequestRef.current) return

      setLoadingProcedures(false)
      if (!result.success) {
        setError(result.message)
        clearData()
        return
      }

      setTopProcedures(result.data)
    },
    [from, to, error, loading, clearData]
  )

  const setSupplyMetric = useCallback(
    async (nextMetric) => {
      supplyMetricRef.current = nextMetric
      setSupplyMetricState(nextMetric)

      if (error || loading) return

      const rangeId = rangeRequestRef.current
      const requestId = ++supplyRequestRef.current
      setLoadingSupplies(true)

      const result = await proceduresService.getSupplyUsage({
        from: from || undefined,
        to: to || undefined,
        metric: nextMetric,
        limit: REPORT_TABLE_LIMIT
      })

      if (rangeId !== rangeRequestRef.current || requestId !== supplyRequestRef.current) return

      setLoadingSupplies(false)
      if (!result.success) {
        setError(result.message)
        clearData()
        return
      }

      setSupplyUsage(result.data)
    },
    [from, to, error, loading, clearData]
  )

  const setProductMetric = useCallback(
    async (nextMetric) => {
      productMetricRef.current = nextMetric
      setProductMetricState(nextMetric)

      if (error || loading) return

      const rangeId = rangeRequestRef.current
      const requestId = ++productRequestRef.current
      setLoadingProducts(true)

      const result = await salesService.getTopProducts({
        from: from || undefined,
        to: to || undefined,
        metric: nextMetric,
        limit: REPORT_TABLE_LIMIT
      })

      if (rangeId !== rangeRequestRef.current || requestId !== productRequestRef.current) return

      setLoadingProducts(false)
      if (!result.success) {
        setError(result.message)
        clearData()
        return
      }

      setTopProducts(result.data)
    },
    [from, to, error, loading, clearData]
  )

  const refresh = useCallback(() => {
    setLoading(true)
    setError(null)
    return loadAll(from, to)
  }, [from, to, loadAll])

  return {
    from,
    setFrom,
    to,
    setTo,
    procedureMetric,
    setProcedureMetric,
    supplyMetric,
    setSupplyMetric,
    productMetric,
    setProductMetric,
    summary,
    topProcedures,
    supplyUsage,
    topProducts,
    loading,
    loadingProcedures,
    loadingSupplies,
    loadingProducts,
    error,
    refresh
  }
}
