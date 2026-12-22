import { ipcMain } from 'electron'
import * as backupService from '../../backend/backup/backupService.js'
import { handleResult } from './ipcResult.js'

export function registerBackupHandlers() {
  ipcMain.handle(
    'backup:createManual',
    handleResult(() => backupService.createManualBackup())
  )
}
