import { ipcMain } from 'electron'
import * as salesService from '../../../backend/modules/sales/salesService.js'
import { handleResult } from '../ipcResult.js'

export function registerSalesHandlers() {
  ipcMain.handle(
    'sales:create',
    handleResult((payload) => salesService.createSale(payload))
  )
  ipcMain.handle(
    'sales:cancel',
    handleResult((saleId) => salesService.cancelSale(saleId))
  )
  ipcMain.handle(
    'sales:getPage',
    handleResult((options) => salesService.getSalesPage(options ?? {}))
  )
  ipcMain.handle(
    'sales:getItems',
    handleResult((saleId) => salesService.getSaleItems(saleId))
  )
  ipcMain.handle(
    'sales:getSummary',
    handleResult((filters) => salesService.getSummary(filters ?? {}))
  )
  ipcMain.handle(
    'sales:getTopProducts',
    handleResult((filters) => salesService.getTopProducts(filters ?? {}))
  )
}
