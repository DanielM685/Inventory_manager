import { useCallback, useEffect, useRef, useState } from 'react'
import * as proceduresService from '../services/proceduresService'
import { formatMoney } from '../utils/format'

export const PROCEDURES_PAGE_SIZE = 50

// Hook de procedimientos (contratos C6, C7, C11 y C15 de ROADMAP.md).
export function useProcedures({ onTemplateCreated } = {}) {
  const [procedures, setProcedures] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)
  const [itemsByProcedure, setItemsByProcedure] = useState({})
  const [loadingItemsFor, setLoadingItemsFor] = useState(null)
  const submittingRef = useRef(false)
  const onTemplateCreatedRef = useRef(onTemplateCreated)

  useEffect(() => {
    onTemplateCreatedRef.current = onTemplateCreated
  }, [onTemplateCreated])

  // Recarga la pagina actual (cambios de pagina y recargas pasan por este efecto).
  useEffect(() => {
    let active = true
    proceduresService
      .getPage({ limit: PROCEDURES_PAGE_SIZE, offset: (page - 1) * PROCEDURES_PAGE_SIZE })
      .then((result) => {
        if (!active) return
        if (!result.success) {
          setError(result.message)
          setLoading(false)
          return
        }
        const lastPage = Math.max(1, Math.ceil(result.data.total / PROCEDURES_PAGE_SIZE))
        if (page > lastPage) {
          // La pagina quedo vacia (p. ej. se anulo su ultimo procedimiento): volver a la anterior.
          setPage(lastPage)
          return
        }
        setProcedures(result.data.items)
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
  const loadProcedures = useCallback((goFirst = false) => {
    setLoading(true)
    setError(null)
    if (goFirst) setPage(1)
    setReloadKey((key) => key + 1)
  }, [])

  const createProcedure = useCallback(
    async (payload) => {
      if (submittingRef.current) return false
      submittingRef.current = true
      setSubmitting(true)
      setError(null)
      setSuccessMessage(null)

      try {
        const result = await proceduresService.create(payload)
        if (result.success) {
          const { procedure, template_created: templateCreated } = result.data
          const baseMessage =
            procedure.price === 0
              ? `Procedimiento "${procedure.name}" registrado como cortesía.`
              : `Procedimiento "${procedure.name}" registrado por ${formatMoney(procedure.price)}.`
          setSuccessMessage(
            templateCreated
              ? `${baseMessage} También se guardó como procedimiento frecuente.`
              : baseMessage
          )
          if (templateCreated) {
            onTemplateCreatedRef.current?.()
          }
          loadProcedures(true)
          return true
        }
        setError(result.message)
        return false
      } finally {
        submittingRef.current = false
        setSubmitting(false)
      }
    },
    [loadProcedures]
  )

  const cancelProcedure = useCallback(
    async (procedureId) => {
      if (submittingRef.current) return false
      submittingRef.current = true
      setSubmitting(true)
      setError(null)
      setSuccessMessage(null)

      try {
        const result = await proceduresService.cancel(procedureId)
        if (result.success) {
          setSuccessMessage(
            'Procedimiento anulado correctamente. Los insumos volvieron al inventario.'
          )
          setItemsByProcedure((prev) => {
            if (!(procedureId in prev)) return prev
            const next = { ...prev }
            delete next[procedureId]
            return next
          })
          loadProcedures()
          return true
        }
        setError(result.message)
        return false
      } finally {
        submittingRef.current = false
        setSubmitting(false)
      }
    },
    [loadProcedures]
  )

  const loadProcedureItems = useCallback(
    async (procedureId) => {
      if (itemsByProcedure[procedureId]) return
      setLoadingItemsFor(procedureId)
      const result = await proceduresService.getItems(procedureId)
      if (result.success) {
        setItemsByProcedure((prev) => ({ ...prev, [procedureId]: result.data }))
      } else {
        setError(result.message)
      }
      setLoadingItemsFor(null)
    },
    [itemsByProcedure]
  )

  const totalPages = Math.max(1, Math.ceil(total / PROCEDURES_PAGE_SIZE))

  return {
    procedures,
    total,
    page,
    pageSize: PROCEDURES_PAGE_SIZE,
    totalPages,
    goToPage,
    loading,
    submitting,
    error,
    successMessage,
    createProcedure,
    cancelProcedure,
    itemsByProcedure,
    loadingItemsFor,
    loadProcedureItems,
    refresh: () => loadProcedures()
  }
}
