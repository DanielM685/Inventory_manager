import { useCallback, useEffect, useState } from 'react'
import * as backupService from '../services/backupService'

export function useBackup() {
  const [backups, setBackups] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeAction, setActiveAction] = useState(null)
  const [restoringFile, setRestoringFile] = useState(null)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  const busy = activeAction !== null

  useEffect(() => {
    let active = true
    backupService.list().then((result) => {
      if (!active) return
      if (result.success) {
        setBackups(result.data)
      } else {
        setError(result.message)
      }
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  const createManualBackup = useCallback(async () => {
    setActiveAction('create')
    setError(null)
    setSuccessMessage(null)
    const result = await backupService.createManual()

    if (result.success) {
      setSuccessMessage(`Copia de seguridad creada correctamente: ${result.data.fileName}`)
      const listResult = await backupService.list()
      if (listResult.success) {
        setBackups(listResult.data)
      } else {
        setError(listResult.message)
      }
      setActiveAction(null)
      return true
    }

    setError(result.message)
    setActiveAction(null)
    return false
  }, [])

  const restoreBackup = useCallback(async (fileName) => {
    setActiveAction('restore')
    setRestoringFile(fileName)
    setError(null)
    setSuccessMessage(null)
    const result = await backupService.restore(fileName)

    if (result.success) {
      setSuccessMessage(
        `Copia restaurada (${fileName}). Se creó una copia de seguridad previa: ${result.data.safetyBackup.fileName}. La aplicación se reiniciará en un momento…`
      )
      return true
    }

    setError(result.message)
    setRestoringFile(null)
    setActiveAction(null)
    return false
  }, [])

  const restoreFromFile = useCallback(async () => {
    setActiveAction('restoreFromFile')
    setError(null)
    setSuccessMessage(null)
    const result = await backupService.restoreFromFile()

    if (result.success) {
      if (result.data?.canceled) {
        setActiveAction(null)
        return false
      }
      setSuccessMessage(
        `Copia restaurada desde archivo. Se creó una copia de seguridad previa: ${result.data.safetyBackup.fileName}. La aplicación se reiniciará en un momento…`
      )
      return true
    }

    setError(result.message)
    setActiveAction(null)
    return false
  }, [])

  const exportCopy = useCallback(async () => {
    setActiveAction('export')
    setError(null)
    setSuccessMessage(null)
    const result = await backupService.exportCopy()
    setActiveAction(null)

    if (result.success) {
      if (result.data?.canceled) {
        return false
      }
      setSuccessMessage(`Copia guardada correctamente en: ${result.data.path}`)
      return true
    }

    setError(result.message)
    return false
  }, [])

  return {
    backups,
    loading,
    busy,
    activeAction,
    restoringFile,
    error,
    successMessage,
    createManualBackup,
    restoreBackup,
    restoreFromFile,
    exportCopy
  }
}
