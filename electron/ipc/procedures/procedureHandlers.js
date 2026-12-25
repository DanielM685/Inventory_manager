import { ipcMain } from 'electron'
import * as proceduresService from '../../../backend/modules/procedures/proceduresService.js'
import * as templatesService from '../../../backend/modules/procedures/templatesService.js'
import { handleResult } from '../ipcResult.js'

export function registerProcedureHandlers() {
  ipcMain.handle(
    'procedures:create',
    handleResult((payload) => proceduresService.createProcedure(payload))
  )
  ipcMain.handle(
    'procedures:cancel',
    handleResult((id) => proceduresService.cancelProcedure(id))
  )
  ipcMain.handle(
    'procedures:getPage',
    handleResult((options) => proceduresService.getProceduresPage(options ?? {}))
  )
  ipcMain.handle(
    'procedures:getItems',
    handleResult((id) => proceduresService.getProcedureItems(id))
  )
  ipcMain.handle(
    'procedures:getTop',
    handleResult((filters) => proceduresService.getTopProcedures(filters ?? {}))
  )
  ipcMain.handle(
    'procedures:getSupplyUsage',
    handleResult((filters) => proceduresService.getSupplyUsage(filters ?? {}))
  )
  ipcMain.handle(
    'procedures:templates:list',
    handleResult(() => templatesService.listTemplates())
  )
  ipcMain.handle(
    'procedures:templates:create',
    handleResult((payload) => templatesService.createTemplate(payload))
  )
  ipcMain.handle(
    'procedures:templates:update',
    handleResult((id, payload) => templatesService.updateTemplate(id, payload))
  )
  ipcMain.handle(
    'procedures:templates:remove',
    handleResult((id) => templatesService.removeTemplate(id))
  )
}
