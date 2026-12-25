import { getDatabase } from '../../database/database.js'

// Acceso a datos de solo lectura para saber que genero cada movimiento (contrato C14 de
// ROADMAP.md, PROCEDIMIENTOS_SPEC.md 7.2). Vive en reports porque une dos dominios:
// inventory no puede conocer ni sales ni procedures.

// Una sola consulta para toda la pagina. Los ids viajan en un unico parametro enlazado
// (json_each): nunca se interpolan en el SQL. Los movimientos sin fila aqui son manuales.
export function findByMovementIds(movementIds) {
  if (movementIds.length === 0) {
    return []
  }

  return getDatabase()
    .prepare(
      `SELECT
         procedure_items.movement_id,
         'procedure' AS type,
         procedures.id,
         procedures.name
       FROM procedure_items
       JOIN procedures ON procedures.id = procedure_items.procedure_id
       WHERE procedure_items.movement_id IN (SELECT value FROM json_each(@ids))
       UNION ALL
       SELECT
         sale_items.movement_id,
         'sale' AS type,
         sale_items.sale_id AS id,
         NULL AS name
       FROM sale_items
       WHERE sale_items.movement_id IN (SELECT value FROM json_each(@ids))`
    )
    .all({ ids: JSON.stringify(movementIds) })
}
