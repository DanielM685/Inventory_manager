// Ejecuta Node con el binario de Electron (ELECTRON_RUN_AS_NODE=1), para usar el
// mismo ABI que la app y poder cargar better-sqlite3 tal como lo compila
// `electron-builder install-app-deps`. Generico: reenvia todos los argumentos.
//
//   node scripts/electron-node.mjs --test "test/**/*.test.mjs"
//   node scripts/electron-node.mjs scripts/otro-script.mjs --flag
import { spawn } from 'node:child_process'
import electronPath from 'electron'

// El backend usa sintaxis ESM en archivos .js sin "type": "module" (el preload con
// sandbox debe seguir siendo CJS): Node lo detecta bien, pero avisa en cada archivo.
const nodeFlags = ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON']

const child = spawn(electronPath, [...nodeFlags, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    child.kill(signal)
  })
}

child.on('error', (error) => {
  console.error('[electron-node] No se pudo iniciar Electron:', error)
  process.exit(1)
})

child.on('exit', (code, signal) => {
  if (signal) {
    console.error(`[electron-node] Electron termino por la senal ${signal}`)
    process.exit(1)
  }
  process.exit(code ?? 1)
})
