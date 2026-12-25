import { useCallback, useEffect, useRef, useState } from 'react'
import * as procedureTemplatesService from '../services/procedureTemplatesService'

// Hook de procedimientos frecuentes (contratos C7, C12 y C16 de ROADMAP.md).
export function useProcedureTemplates() {
  const [templates, setTemplates] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)
  const requestIdRef = useRef(0)

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current
    setLoading(true)
    setError(null)
    const result = await procedureTemplatesService.list()

    if (requestId !== requestIdRef.current) return

    if (result.success) {
      setTemplates(result.data)
    } else {
      setError(result.message)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    let active = true
    const requestId = ++requestIdRef.current

    procedureTemplatesService.list().then((result) => {
      if (!active || requestId !== requestIdRef.current) return
      if (result.success) {
        setTemplates(result.data)
      } else {
        setError(result.message)
      }
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [])

  const createTemplate = useCallback(
    async (payload) => {
      setSubmitting(true)
      setError(null)
      setSuccessMessage(null)
      const result = await procedureTemplatesService.create(payload)
      setSubmitting(false)

      if (result.success) {
        setSuccessMessage(`Procedimiento frecuente "${result.data.name}" creado correctamente.`)
        await load()
        return true
      }
      setError(result.message)
      return false
    },
    [load]
  )

  // C12: updateTemplate reemplaza todos los insumos y el precio sugerido,
  // asi que siempre enviamos ambos campos aunque esten vacios.
  const updateTemplate = useCallback(
    async (id, payload) => {
      setSubmitting(true)
      setError(null)
      setSuccessMessage(null)
      const fullPayload = {
        ...payload,
        suggested_price: payload?.suggested_price ?? null,
        items: payload?.items ?? []
      }
      const result = await procedureTemplatesService.update(id, fullPayload)
      setSubmitting(false)

      if (result.success) {
        setSuccessMessage(
          `Procedimiento frecuente "${result.data.name}" actualizado correctamente.`
        )
        await load()
        return true
      }
      setError(result.message)
      return false
    },
    [load]
  )

  const removeTemplate = useCallback(
    async (id, name) => {
      setSubmitting(true)
      setError(null)
      setSuccessMessage(null)
      const result = await procedureTemplatesService.remove(id)
      setSubmitting(false)

      if (result.success) {
        setSuccessMessage(
          name
            ? `Procedimiento frecuente "${name}" eliminado correctamente.`
            : 'Procedimiento frecuente eliminado correctamente.'
        )
        await load()
        return true
      }
      setError(result.message)
      return false
    },
    [load]
  )

  return {
    templates,
    loading,
    submitting,
    error,
    successMessage,
    createTemplate,
    updateTemplate,
    removeTemplate,
    refresh: load
  }
}
