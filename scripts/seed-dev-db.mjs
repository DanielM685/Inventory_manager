import { existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { closeDatabase, initDatabase } from '../backend/database/database.js'
import {
  createProduct,
  registerEntry,
  registerExit
} from '../backend/modules/inventory/inventoryService.js'
import { createSale } from '../backend/modules/sales/salesService.js'

const DB_PATH = join(process.cwd(), 'data', 'consultorio.db')
const FORCE = process.argv.includes('--force')

function formatDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function saleDateDaysAgo(daysAgo) {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() - daysAgo)
  return formatDate(date)
}

function removeDbFiles(filePath) {
  for (const suffix of ['', '-wal', '-shm']) {
    const target = `${filePath}${suffix}`
    if (existsSync(target)) {
      rmSync(target, { force: true })
    }
  }
}

function main() {
  if (existsSync(DB_PATH)) {
    if (!FORCE) {
      console.error(
        `[seed:dev] La base de datos ya existe en ${DB_PATH}. ` +
          'No se modificó. Usa --force para recrearla.'
      )
      process.exit(1)
    }
    removeDbFiles(DB_PATH)
  }

  initDatabase(DB_PATH)

  try {
    const products = []
    const productDefs = [
      {
        name: 'Guantes de látex talla M',
        category: 'Insumos',
        minimum_quantity: 3,
        cost_price: 120,
        sale_price: 180
      },
      {
        name: 'Cubrebocas tricapa',
        category: 'Insumos',
        minimum_quantity: 3,
        cost_price: 80,
        sale_price: 130
      },
      {
        name: 'Alcohol en gel 500ml',
        category: 'Higiene',
        minimum_quantity: 3,
        cost_price: 90,
        sale_price: 150
      },
      {
        name: 'Jeringa 5ml',
        category: 'Insumos',
        minimum_quantity: 3,
        cost_price: 25,
        sale_price: 45
      },
      {
        name: 'Gasas estériles 10x10',
        category: 'Curación',
        minimum_quantity: 3,
        cost_price: 60,
        sale_price: 100
      },
      {
        name: 'Termómetro digital',
        category: 'Equipo',
        minimum_quantity: 3,
        cost_price: 200,
        sale_price: 320
      },
      {
        name: 'Algodón 500g',
        category: 'Curación',
        minimum_quantity: 3,
        cost_price: 70,
        sale_price: 120
      },
      {
        name: 'Vendas elásticas 10cm',
        category: 'Curación',
        minimum_quantity: 3,
        cost_price: 55,
        sale_price: 95
      },
      {
        name: 'Agua oxigenada 250ml',
        category: 'Higiene',
        minimum_quantity: 3,
        cost_price: 35,
        sale_price: 60
      },
      {
        name: 'Paracetamol 500mg caja',
        category: 'Medicamento',
        minimum_quantity: 3,
        cost_price: 45,
        sale_price: 85
      },
      {
        name: 'Ibuprofeno 400mg caja',
        category: 'Medicamento',
        minimum_quantity: 3,
        cost_price: 50,
        sale_price: 90
      },
      {
        name: 'Suero oral 500ml',
        category: 'Medicamento',
        minimum_quantity: 3,
        cost_price: 30,
        sale_price: 55
      },
      {
        name: 'Oxímetro de pulso',
        category: 'Equipo',
        minimum_quantity: 5,
        cost_price: 350,
        sale_price: 520
      },
      {
        name: 'Tensiómetro digital',
        category: 'Equipo',
        minimum_quantity: 5,
        cost_price: 480,
        sale_price: 700
      },
      {
        name: 'Estetoscopio básico',
        category: 'Equipo',
        minimum_quantity: 5,
        cost_price: 260,
        sale_price: 420
      }
    ]

    for (const def of productDefs) {
      const product = createProduct({
        name: def.name,
        category: def.category,
        quantity: 0,
        minimum_quantity: def.minimum_quantity,
        cost_price: def.cost_price,
        sale_price: def.sale_price
      })
      products.push(product)
    }

    // 100 movimientos directos: 60 entradas (qty 4) + 40 salidas (qty 1) = 100.
    // Stock resultante por producto: 4*4 - salidas = 16 - salidas (2 o 3) => 13 o 14.
    for (let i = 0; i < products.length; i += 1) {
      const productId = products[i].id
      for (let e = 0; e < 4; e += 1) {
        registerEntry(productId, 4)
      }
    }

    const exitPlan = [3, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 3, 3, 3]
    for (let i = 0; i < products.length; i += 1) {
      const productId = products[i].id
      for (let x = 0; x < exitPlan[i]; x += 1) {
        registerExit(productId, 1)
      }
    }

    // 60 ventas de 1 línea (qty 1), repartidas en los últimos 30 días (2 por día).
    // Distribución: 12 productos x 3 ventas = 36, 3 productos x 8 ventas = 24. Total 60.
    // Los últimos 3 productos quedan con stock 5 y mínimo 5 => exactamente 3 en stock bajo.
    const salesPlan = []
    for (let i = 0; i < 12; i += 1) {
      for (let c = 0; c < 3; c += 1) {
        salesPlan.push(products[i].id)
      }
    }
    for (let i = 12; i < 15; i += 1) {
      for (let c = 0; c < 8; c += 1) {
        salesPlan.push(products[i].id)
      }
    }

    for (let index = 0; index < salesPlan.length; index += 1) {
      const productId = salesPlan[index]
      const product = products.find((p) => p.id === productId)
      const daysAgo = 29 - Math.floor(index / 2)
      createSale({
        sale_date: saleDateDaysAgo(daysAgo),
        items: [
          {
            product_id: productId,
            quantity: 1,
            unit_price: product.sale_price
          }
        ]
      })
    }

    console.log('[seed:dev] Base de datos sembrada correctamente en ' + DB_PATH)
    console.log(
      '[seed:dev] Productos: 15, movimientos directos: 100, ventas: 60 (total movimientos: 160).'
    )
  } finally {
    closeDatabase()
  }
}

main()
