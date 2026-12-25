import { ipcMain } from 'electron'
import * as inventoryService from '../../../backend/modules/inventory/inventoryService.js'
import * as reportsService from '../../../backend/modules/reports/reportsService.js'
import { handleResult } from '../ipcResult.js'

export function registerMovementHandlers() {
  ipcMain.handle(
    'inventory:movements:registerEntry',
    handleResult((productId, quantity) => inventoryService.registerEntry(productId, quantity))
  )
  ipcMain.handle(
    'inventory:movements:registerExit',
    handleResult((productId, quantity) => inventoryService.registerExit(productId, quantity))
  )
  ipcMain.handle(
    'inventory:movements:getPage',
    handleResult((options) => reportsService.getMovementHistoryPage(options ?? {}))
  )
  ipcMain.handle(
    'inventory:movements:getByProduct',
    handleResult((productId) => inventoryService.getMovementsByProduct(productId))
  )
}
