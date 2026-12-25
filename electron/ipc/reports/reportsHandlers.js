import { ipcMain } from 'electron'
import * as reportsService from '../../../backend/modules/reports/reportsService.js'
import { handleResult } from '../ipcResult.js'

export function registerReportsHandlers() {
  ipcMain.handle(
    'reports:getSummary',
    handleResult((filters) => reportsService.getSummary(filters ?? {}))
  )
}
