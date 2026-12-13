import { useCallback, useState } from 'react'
import * as backupService from '../services/backupService'

export function useBackup() {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  const createManualBackup = useCallback(async () => {
    setSubmitting(true)
    setError(null)
    setSuccessMessage(null)
    const result = await backupService.createManual()
    setSubmitting(false)

    if (result.success) {
      setSuccessMessage(`Copia de seguridad creada correctamente: ${result.data.fileName}`)
      return true
    }
    setError(result.message)
    return false
  }, [])

  return { submitting, error, successMessage, createManualBackup }
}
