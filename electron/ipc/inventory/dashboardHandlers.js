import { ipcMain } from 'electron'
import * as dashboardService from '../../../backend/modules/inventory/dashboardService.js'
import * as reportsService from '../../../backend/modules/reports/reportsService.js'
import { handleResult } from '../ipcResult.js'

export function registerDashboardHandlers() {
  ipcMain.handle(
    'inventory:dashboard:getSummary',
    handleResult(() => dashboardService.getSummary())
  )
  ipcMain.handle(
    'inventory:dashboard:getLowStockProducts',
    handleResult(() => dashboardService.getLowStockProducts())
  )
  ipcMain.handle(
    'inventory:dashboard:getRecentMovements',
    handleResult(() => reportsService.getRecentMovements())
  )
}
