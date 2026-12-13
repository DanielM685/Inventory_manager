import * as productRepository from './productRepository.js'
import * as movementRepository from './movementRepository.js'

// Consultas de solo lectura para el Dashboard (ver Fase 5 de PROYECT_SPEC.md).
// A diferencia de inventoryService.js, aqui no hay reglas de negocio que decidan
// "que es correcto" ni escrituras: solo se agregan/preparan datos ya existentes
// para la interfaz. Sin SQL directo: todo pasa por los repositories.

const RECENT_MOVEMENTS_LIMIT = 10

export function getSummary() {
  const totalProducts = productRepository.count()
  const lowStockCount = productRepository.findLowStock().length
  const recentMovementsCount = movementRepository.findRecent(RECENT_MOVEMENTS_LIMIT).length

  return { totalProducts, lowStockCount, recentMovementsCount }
}

export function getLowStockProducts() {
  return productRepository.findLowStock().map((product) => ({
    id: product.id,
    name: product.name,
    quantity: product.quantity,
    minimum_quantity: product.minimum_quantity
  }))
}

export function getRecentMovements() {
  return movementRepository.findRecent(RECENT_MOVEMENTS_LIMIT).map((movement) => ({
    id: movement.id,
    product_name: movement.product_name,
    type: movement.type,
    quantity: movement.quantity,
    created_at: movement.created_at
  }))
}
