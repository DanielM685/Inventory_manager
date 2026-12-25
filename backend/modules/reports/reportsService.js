import * as inventoryService from '../inventory/inventoryService.js'
import * as dashboardService from '../inventory/dashboardService.js'
import * as salesService from '../sales/salesService.js'
import * as proceduresService from '../procedures/proceduresService.js'
import * as movementOriginRepository from './movementOriginRepository.js'

// Unico lugar que combina dominios (PROCEDIMIENTOS_SPEC.md 7.1): totales y origen de los
// movimientos. Solo lectura. Las validaciones y el SQL de cada dominio son de sus services.

// Contrato C13 de ROADMAP.md. Los dos services validan el rango de fechas.
export function getSummary(filters = {}) {
  const procedures = proceduresService.getSummary(filters)
  const { sales_count, ...salesAmounts } = salesService.getSummary(filters)
  const sales = { count: sales_count, ...salesAmounts }

  const revenue = procedures.revenue + sales.revenue
  const cost = procedures.cost + sales.cost
  const profit = revenue - cost

  return {
    procedures,
    sales,
    total: {
      revenue,
      cost,
      profit,
      margin: revenue === 0 ? null : profit / revenue,
      missing_cost_count: procedures.missing_cost_count + sales.missing_cost_count
    }
  }
}

// Añade `origin` (contrato C14) sin quitar ningun campo del movimiento.
function withOrigin(movements) {
  const rows = movementOriginRepository.findByMovementIds(movements.map((movement) => movement.id))
  const originByMovementId = new Map(
    rows.map(({ movement_id, type, id, name }) => [movement_id, { type, id, name }])
  )

  return movements.map((movement) => ({
    ...movement,
    origin: originByMovementId.get(movement.id) ?? null
  }))
}

export function getMovementHistoryPage(options = {}) {
  const page = inventoryService.getMovementHistoryPage(options)
  return { ...page, items: withOrigin(page.items) }
}

export function getRecentMovements() {
  return withOrigin(dashboardService.getRecentMovements())
}
