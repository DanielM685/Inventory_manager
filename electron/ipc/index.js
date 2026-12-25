import { registerSystemHandlers } from './systemHandlers.js'
import { registerProductHandlers } from './inventory/productHandlers.js'
import { registerMovementHandlers } from './inventory/movementHandlers.js'
import { registerDashboardHandlers } from './inventory/dashboardHandlers.js'
import { registerBackupHandlers } from './backupHandlers.js'
import { registerSalesHandlers } from './sales/salesHandlers.js'
import { registerProcedureHandlers } from './procedures/procedureHandlers.js'
import { registerReportsHandlers } from './reports/reportsHandlers.js'

// Punto unico de registro de handlers IPC, organizados por dominio.
export function registerIpcHandlers() {
  registerSystemHandlers()
  registerProductHandlers()
  registerMovementHandlers()
  registerDashboardHandlers()
  registerBackupHandlers()
  registerSalesHandlers()
  registerProcedureHandlers()
  registerReportsHandlers()
}
