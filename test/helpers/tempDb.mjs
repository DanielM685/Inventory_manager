// Utilidades de prueba para trabajar con una BD SQLite real en una carpeta temporal
// de os.tmpdir(). Las pruebas nunca tocan data/ ni backups/ del proyecto.
//
// Uso tipico con node:test:
//
//   let tmp
//   beforeEach(() => { tmp = createTempDb() })
//   afterEach(() => tmp.cleanup())
//
// Este archivo es compartido por las olas siguientes: se usa, no se modifica.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { closeDatabase, initDatabase } from '../../backend/database/database.js'

// Crea una carpeta temporal vacia. cleanup() la borra con todo su contenido.
export function createTempDir(prefix = 'inventario-test-') {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  return {
    dir,
    cleanup() {
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })
    }
  }
}

// Inicializa la BD de la app (initDatabase, ya migrada a la version actual) en una
// carpeta temporal. cleanup() cierra la BD (closeDatabase) y borra la carpeta.
export function createTempDb() {
  const tempDir = createTempDir()
  const filePath = join(tempDir.dir, 'consultorio.db')

  let db
  try {
    db = initDatabase(filePath)
  } catch (error) {
    tempDir.cleanup()
    throw error
  }

  return {
    db,
    dir: tempDir.dir,
    filePath,
    cleanup() {
      closeDatabase()
      tempDir.cleanup()
    }
  }
}
