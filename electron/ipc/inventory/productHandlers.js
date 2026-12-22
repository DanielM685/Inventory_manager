import { ipcMain } from 'electron'
import * as inventoryService from '../../../backend/modules/inventory/inventoryService.js'
import { handleResult } from '../ipcResult.js'

export function registerProductHandlers() {
  ipcMain.handle(
    'inventory:products:getAll',
    handleResult(() => inventoryService.getAllProducts())
  )
  ipcMain.handle(
    'inventory:products:search',
    handleResult((term) => inventoryService.searchProducts(term))
  )
  ipcMain.handle(
    'inventory:products:getById',
    handleResult((id) => inventoryService.getProductById(id))
  )
  ipcMain.handle(
    'inventory:products:create',
    handleResult((payload) => inventoryService.createProduct(payload))
  )
  ipcMain.handle(
    'inventory:products:update',
    handleResult((id, payload) => inventoryService.updateProduct(id, payload))
  )
  ipcMain.handle(
    'inventory:products:remove',
    handleResult((id) => inventoryService.deleteProduct(id))
  )
}
