# Consultorio Inventory App
## Project Specification Document

## 1. Descripción general

Este proyecto consiste en una aplicación de escritorio híbrida para la gestión de inventario de un consultorio médico pequeño.

La aplicación debe ser intuitiva, rápida y fácil de usar para personal no técnico. El objetivo principal es permitir que la doctora pueda controlar los productos del consultorio sin necesidad de procesos complejos.

La primera versión del sistema estará enfocada únicamente en inventario, pero la arquitectura debe estar preparada para incorporar funcionalidades futuras como:

- Historia clínica.
- Agenda de pacientes.
- Facturación.
- Gestión de usuarios.
- Reportes avanzados.

---

# 2. Tipo de aplicación

La aplicación será una aplicación de escritorio híbrida.

El usuario final debe percibirla como un programa tradicional instalado en el computador:

```
Inventario Consultorio.exe
```

Sin embargo, internamente utilizará tecnologías web modernas.

Arquitectura general:

```
Electron (Main Process)
    |
    |  preload.js + contextBridge + IPC
    |
React + Vite (Renderer Process)
    |
    |  window.api.* (vía IPC de vuelta al Main Process)
    |
Application Services
    |
    |
Repositories
    |
    |
SQLite Database
```

El detalle de esta separación entre Main Process y Renderer Process se define en la sección 4.

---

# 3. Tecnologías seleccionadas

## Desktop Framework

### Electron

Responsabilidades:

- Crear la aplicación de escritorio.
- Administrar ventanas.
- Crear instalador.
- Integración con sistema operativo.
- Ejecutar todo el código con acceso a Node.js (base de datos, sistema de archivos) exclusivamente en el **Main Process**.

Configuración de seguridad obligatoria en `BrowserWindow`:

```
contextIsolation: true
nodeIntegration: false
sandbox: true (cuando sea posible)
```

---

## Integración Electron + React + Vite

### electron-vite

Se utilizará **electron-vite** para integrar Electron, React y Vite en un único flujo de desarrollo y build.

Razones:

- Configura automáticamente los tres entornos (main, preload, renderer) con Vite.
- Maneja hot-reload del renderer y recarga del main/preload en desarrollo.
- Evita configurar manualmente procesos de build separados.
- Genera una estructura de salida compatible con `electron-builder` para la Fase 7.

No se usará una configuración manual de Vite + Electron ni otras alternativas (`vite-plugin-electron`, scripts custom) salvo que electron-vite resulte insuficiente.

---

## Frontend

### React + Vite

Responsabilidades:

- Crear interfaz gráfica.
- Manejar navegación.
- Formularios.
- Tablas.
- Componentes visuales.

El código de React se ejecuta siempre en el **Renderer Process**, sin acceso directo a Node.js ni a better-sqlite3 (ver sección 4).

---

## Estilos

### Tailwind CSS

Utilizar Tailwind para construir una interfaz limpia y consistente.

---

## Base de datos

### SQLite

La aplicación será completamente local.

La base de datos será un archivo:

```
consultorio.db
```

No se utilizarán servidores externos.

La ubicación del archivo difiere entre desarrollo y producción (ver sección 8.2).

---

## Acceso a base de datos

### better-sqlite3

Se utilizará better-sqlite3 para manejar SQLite.

Razones:

- Aplicación local.
- Menor complejidad.
- Buen rendimiento.
- Menos dependencias.
- Fácil empaquetado con Electron.

**better-sqlite3 solamente puede vivir en el Main Process.** Es un módulo nativo y síncrono de Node.js; el Renderer Process no tiene ni debe tener acceso directo a él (ver sección 4).

No utilizar Prisma ni otros ORM.

---

# 4. Arquitectura de procesos Electron (Main vs Renderer)

Electron ejecuta dos tipos de proceso con responsabilidades y permisos distintos. Esta separación es obligatoria y no debe romperse.

## 4.1 Main Process

- Es el único proceso con acceso a Node.js, al sistema de archivos y a módulos nativos.
- Aquí vive toda la capa de datos: `backend/database` y `backend/modules/<dominio>` (ver 5.2).
- Aquí vive **better-sqlite3**. Nunca se importa ni se referencia desde el Renderer.
- Expone funcionalidad al Renderer únicamente a través de handlers IPC (`electron/ipc/`).

## 4.2 Renderer Process

- Es donde corre React (`src/`).
- No tiene acceso a Node.js, al sistema de archivos ni a better-sqlite3.
- Solo puede comunicarse con el Main Process a través del objeto expuesto por `preload.js` (por convención, `window.api`).

## 4.3 preload.js + contextBridge + IPC

`preload.js` es la única puerta de entrada entre ambos procesos. Usa `contextBridge.exposeInMainWorld` para exponer un conjunto controlado y explícito de funciones (nunca `ipcRenderer` completo).

Flujo de comunicación para cualquier operación (ejemplo: registrar una salida de inventario):

```
ProductPage.jsx / MovementForm.jsx   (Renderer)
        ↓
src/services/movementService.js      (Renderer, adaptador — ver 5.x)
        ↓  window.api.movements.registerExit(...)
preload.js                            (contextBridge.exposeInMainWorld)
        ↓  ipcRenderer.invoke(...)
electron/ipc/inventory/movementHandlers.js      (Main, ipcMain.handle(...))
        ↓
backend/modules/inventory/inventoryService.js   (Main, lógica de negocio)
        ↓
backend/modules/inventory/movementRepository.js (Main, SQL)
        ↓
SQLite (better-sqlite3)
```

Reglas para esta capa:

- Cada operación expuesta a React debe declararse explícitamente en `preload.js` (no exponer canales genéricos tipo `invoke(channel, ...args)`).
- Los handlers en `electron/ipc/` se organizan por dominio, en un subdirectorio por módulo (`electron/ipc/inventory/productHandlers.js`, `electron/ipc/inventory/movementHandlers.js`), igual que `backend/modules/` (ver 5.2).
- Los handlers IPC no contienen lógica de negocio: delegan directamente al service del módulo correspondiente.
- Handlers que no pertenecen a ningún dominio de negocio (pruebas de conectividad, utilidades transversales) viven sueltos en `electron/ipc/` (ej. `systemHandlers.js`), sin subcarpeta.

---

# 5. Principios de arquitectura

La aplicación debe seguir separación por capas, ahora repartidas explícitamente entre Renderer y Main Process:

```
UI (Renderer)
 |
src/services (Renderer — adaptador hacia window.api, SIN lógica de negocio)
 |
 ── IPC (preload.js + contextBridge) ──
 |
backend/modules/<dominio>/*Service.js       (Main — lógica de negocio)
 |
backend/modules/<dominio>/*Repository.js    (Main — acceso exclusivo a SQLite)
 |
Database (SQLite vía better-sqlite3)
```

No colocar consultas SQL directamente dentro de componentes React, ni dentro de `src/services`, ni dentro de ningún `*Service.js` de `backend/modules`.

## 5.1 Responsabilidad de cada capa

- **`src/services/*.js`** (Renderer): es únicamente una capa adaptadora hacia `window.api`. Traduce llamadas de la UI en invocaciones IPC y devuelve el resultado. No valida reglas de negocio ni contiene cálculos de inventario — eso ya se resolvió en el Main Process.
- **`backend/modules/<dominio>/*Service.js`** (Main): contiene toda la lógica de negocio del dominio — validaciones (cantidades negativas, stock insuficiente), cálculo de actualización de inventario, reglas de confirmación. Es la única capa que decide "qué es correcto".
- **`backend/modules/<dominio>/*Repository.js`** (Main): contiene **exclusivamente** acceso a SQLite (consultas preparadas con better-sqlite3). No contiene reglas de negocio ni validaciones; solo lee/escribe lo que se le pide.

Ejemplo actualizado del flujo por capas:

```
ProductPage.jsx (Renderer)
        ↓
src/services/inventoryService.js (Renderer, adaptador)
        ↓  IPC
electron/ipc/inventory/productHandlers.js (Main)
        ↓
backend/modules/inventory/inventoryService.js (Main, lógica de negocio)
        ↓
backend/modules/inventory/productRepository.js (Main, SQL puro)
        ↓
SQLite
```

Nota: existe intencionalmente un `inventoryService.js` en el Renderer (`src/services/`) y otro en el Main (`backend/modules/inventory/`). Cumplen roles distintos (adaptador vs lógica real) y no deben confundirse ni fusionarse.

## 5.2 Organización por dominio (módulos)

`backend/` y `electron/ipc/` se organizan **por dominio de negocio**, no por capa técnica. Dentro de cada módulo conviven repository(s) y service(s) del mismo dominio; el sufijo del archivo (`*Repository.js`, `*Service.js`) es lo que indica la capa, no la carpeta contenedora:

```
backend/modules/inventory/
├── productRepository.js
├── movementRepository.js
└── inventoryService.js
```

Razones:

- El spec ya contempla módulos futuros independientes entre sí (`patients`, `appointments`, `billing`, `users` — ver sección 11). Agruparlos por dominio evita mezclar en una sola carpeta plana de `repositories/`/`services/` archivos de features sin relación.
- Cada módulo nuevo se agrega sin tocar los existentes: `backend/modules/patients/`, `backend/modules/billing/`, etc., el día que se implementen.
- No se crea una subcarpeta por capa dentro del módulo (nada de `inventory/repositories/` + `inventory/services/`): con el tamaño actual del proyecto eso es indirección innecesaria. Se reevaluará solo si un módulo individual crece demasiado.
- `backend/database/` queda fuera de `modules/` porque es infraestructura compartida por todos los dominios, no lógica de un dominio particular.
- `electron/ipc/` sigue el mismo criterio: `electron/ipc/inventory/productHandlers.js`, `electron/ipc/inventory/movementHandlers.js`. Los handlers que no pertenecen a un dominio (pruebas de conectividad, utilidades transversales) permanecen sueltos en `electron/ipc/` (ej. `systemHandlers.js`).

---

# 6. Estructura del proyecto esperada

```
consultorio-inventory/

│
├── electron/
│   ├── main.js              → Main Process: crea la ventana (BrowserWindow),
│   │                           configura contextIsolation/sandbox, ciclo de vida.
│   ├── preload.js           → Única puerta Renderer↔Main. contextBridge.exposeInMainWorld
│   │                           expone "window.api" con funciones explícitas.
│   └── ipc/                 → Handlers ipcMain.handle(...), organizados por dominio (ver 5.2).
│       ├── systemHandlers.js    → transversal, sin dominio (pruebas de conectividad)
│       └── inventory/
│           ├── productHandlers.js
│           └── movementHandlers.js
│
│
├── src/                     → Renderer Process (React). Sin acceso a Node.js.
│   ├── components/
│   ├── pages/
│   ├── hooks/
│   ├── services/            → Adaptadores hacia window.api. SIN lógica de negocio.
│   └── App.jsx
│
│
├── backend/                 → Main Process. Toda la lógica de datos vive aquí.
│   ├── database/
│   │   └── database.js      → Conexión better-sqlite3, creación de tablas,
│   │                           control de versión de esquema (ver 8.3),
│   │                           resolución de ruta dev/producción (ver 8.2).
│   │
│   └── modules/             → Un subdirectorio por dominio de negocio (ver 5.2).
│       └── inventory/
│           ├── productRepository.js    → SQL puro, sin reglas de negocio
│           ├── movementRepository.js   → SQL puro, sin reglas de negocio
│           └── inventoryService.js     → lógica de negocio (validaciones, cálculo de stock)
│
│
├── data/
│   └── consultorio.db       → Solo en desarrollo (ver 8.2 para producción)
│
├── backups/
│
├── package.json
└── README.md
```

Módulos futuros (ver sección 11) se agregarán como hermanos de `inventory/` dentro de `backend/modules/` y `electron/ipc/` (por ejemplo `backend/modules/patients/`, `electron/ipc/patients/`), sin modificar los módulos existentes.

---

# 7. Alcance de la primera versión (MVP)

La primera versión debe implementar únicamente:

## Productos

Permitir:

- Crear productos.
- Editar productos.
- Eliminar productos.
- Consultar inventario.

---

## Movimientos

Permitir:

- Registrar entradas.
- Registrar salidas.
- Consultar historial.

---

## Dashboard

Mostrar:

- Cantidad total de productos.
- Productos con inventario bajo.
- Últimos movimientos.

---

# 8. Modelo de datos

## 8.1 Tabla products

Representa los productos disponibles.

Campos:

```
id
name
category
quantity
minimum_quantity
created_at
updated_at
```

Ejemplo:

```
id: 1
name: Guantes de nitrilo
category: Bioseguridad
quantity: 200
minimum_quantity: 50
```

---

## Tabla movements

Registra cada cambio de inventario.

Campos:

```
id
product_id
type
quantity
created_at
```

El campo type solamente acepta:

```
ENTRY
EXIT
```

Ejemplo:

```
Producto:
Guantes de nitrilo

Tipo:
EXIT

Cantidad:
5

Fecha:
Automática
```

---

## Tabla users (preparación futura)

No implementar interfaz todavía.

Debe existir como preparación:

```
id
name
role
```

---

## 8.2 Ubicación de la base de datos (dev vs producción)

- **Desarrollo:** `data/consultorio.db`, dentro del repositorio.
- **Producción:** el archivo `.db` **debe** ubicarse en `app.getPath('userData')`, nunca dentro de la carpeta de instalación de la aplicación.

Razón: en Windows, la carpeta de instalación (ej. `Program Files`) suele ser de solo lectura para el usuario estándar, mientras que `userData` es una ruta de escritura garantizada y específica del usuario/sistema operativo.

`backend/database/database.js` debe resolver la ruta según el entorno (`app.isPackaged` o equivalente), no usar una ruta fija.

---

## 8.3 Estrategia de versionado de esquema

No se utilizará un sistema externo de migraciones (sin Knex, sin Prisma Migrate, sin herramientas de terceros).

La estrategia inicial es un **control simple de versión de esquema**:

- Se mantiene una tabla o valor (`PRAGMA user_version` de SQLite, o una tabla mínima `schema_meta` con un campo `version`) que indica la versión actual del esquema.
- Al iniciar la aplicación, `database.js` compara la versión almacenada contra la versión esperada por el código.
- Si la versión almacenada es menor, se ejecutan en orden los bloques de creación/alteración de tablas correspondientes (sentencias `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE` escritas a mano) hasta alcanzar la versión esperada, y se actualiza el valor.
- Si la versión coincide, no se ejecuta nada adicional.

Esto es suficiente para el alcance actual (pocas tablas, cambios de esquema poco frecuentes) y evita agregar una dependencia externa. Si el proyecto crece significativamente, se puede reevaluar en una fase posterior.

---

# 9. Reglas de negocio

## Actualización de inventario

Cuando se registra una entrada:

```
cantidad_actual =
cantidad_actual + cantidad_ingresada
```

Cuando se registra una salida:

```
cantidad_actual =
cantidad_actual - cantidad_usada
```

---

## Atomicidad de movimientos

Las operaciones que modifiquen inventario deben ejecutarse mediante transacciones SQLite. Registrar un movimiento y actualizar la cantidad del producto deben ocurrir como una única operación atómica. Si una parte falla, todos los cambios deben revertirse.

En la práctica (Fase 4), esto significa que `inventoryService.js` no debe hacer dos escrituras independientes (insertar en `movements` y luego actualizar `products.quantity` por separado); ambas deben quedar envueltas en una transacción de better-sqlite3 (`db.transaction(...)`), de modo que un fallo a mitad de camino no deje el inventario en un estado inconsistente (por ejemplo, un movimiento registrado sin que la cantidad del producto se haya actualizado, o viceversa).

---

## Eliminación de productos

- Un producto **sin movimientos asociados** puede eliminarse físicamente.
- Un producto **con historial de movimientos** no debe eliminarse físicamente, para preservar la trazabilidad del inventario.
- En ese caso, la aplicación debe informarle al usuario que el producto no puede eliminarse, en vez de fallar silenciosamente o con un error técnico.

Esta regla la decide `backend/modules/inventory/inventoryService.js` antes de invocar el repository (ver 5.1/5.2). A nivel de base de datos ya existe una restricción de integridad equivalente (`movements.product_id` con `ON DELETE RESTRICT`, ver sección 8), que actúa como último respaldo; el service es responsable de detectar el caso primero y devolver un mensaje claro, no de dejar que el usuario vea el error de la base de datos.

---

## Validaciones

El sistema debe:

- Evitar cantidades negativas.
- Evitar salidas mayores al inventario disponible.
- Confirmar antes de eliminar productos.
- Evitar eliminar productos con historial de movimientos (ver "Eliminación de productos" arriba).
- Mostrar mensajes claros al usuario.

Estas validaciones viven en `backend/modules/inventory/inventoryService.js` (ver 5.1/5.2), no en `src/services` ni en los repositorios.

---

# 10. Diseño de interfaz

La interfaz debe priorizar simplicidad.

La usuaria principal es una doctora que no necesariamente tiene conocimientos técnicos.

---

## Pantalla principal

Dashboard:

Debe mostrar:

```
Inventario

Productos registrados: XX

Productos bajos: XX


Últimos movimientos:

+ Guantes 100
- Gasas 5
- Jeringas 10
```

---

## Pantalla productos

Debe permitir:

- Buscar productos.
- Crear producto.
- Editar producto.
- Ver cantidad disponible.

Campos visibles:

```
Nombre
Categoría
Cantidad
Cantidad mínima
```

---

## Registrar salida

Formulario mínimo:

```
Producto

Cantidad utilizada

Guardar
```

La fecha y tipo de movimiento son automáticos.

---

## Registrar entrada

Formulario:

```
Producto

Cantidad agregada

Guardar
```

---

# 11. Funcionalidades futuras consideradas

No implementar todavía, pero mantener arquitectura compatible.

## Pacientes

Futuro:

```
patients

id
name
document
phone
```

---

## Historia clínica

Futuro:

```
medical_records

id
patient_id
date
notes
```

---

## Agenda

Futuro:

```
appointments

id
patient_id
date
status
```

---

## Facturación

Futuro:

```
invoices

id
patient_id
date
amount
```

---

Nota: cuando se implemente cualquiera de estos dominios, su código de Main Process vivirá en `backend/modules/<dominio>/` y sus handlers IPC en `electron/ipc/<dominio>/`, como hermanos de `inventory/` (ver 5.2), sin modificar los módulos existentes.

---

# 12. Desarrollo por etapas

## Fase 1: Configuración inicial

Crear:

- Proyecto Electron + React + Vite integrado con **electron-vite**.
- Tailwind.
- better-sqlite3 (instalado y compilado correctamente contra el ABI de Electron).
- Configuración de seguridad base: `contextIsolation: true`, `nodeIntegration: false`, `preload.js` mínimo.

Resultado esperado:

La aplicación abre una ventana correctamente, con el Renderer (React) aislado del Main Process según lo definido en la sección 4.

---

## Fase 2: Base de datos

Implementar:

- Conexión SQLite en `backend/database/database.js`, resolviendo la ruta según entorno (ver 8.2).
- Creación de tablas mediante el control de versión de esquema descrito en 8.3.
- Repositories iniciales en `backend/modules/inventory/` (`productRepository.js`, `movementRepository.js`), exclusivamente acceso a SQLite.

---

## Fase 3: Gestión de productos

Implementar:

- CRUD completo (Main: `backend/modules/inventory/productRepository.js` + `inventoryService.js`; Main IPC: `electron/ipc/inventory/productHandlers.js`; Renderer: adaptador en `src/services`).
- Interfaz de productos.

---

## Fase 4: Movimientos

Implementar:

- Entrada.
- Salida.
- Actualización automática de cantidades.
- Historial.

---

## Fase 5: Dashboard

Implementar:

- Resumen de inventario.
- Alertas de bajo stock.
- Últimos movimientos.

---

## Fase 6: Calidad

Agregar:

- Validaciones.
- Manejo de errores.
- Confirmaciones.
- Mejoras visuales.

---

## Fase 7: Distribución

Crear:

- Instalador Windows (electron-builder), asegurando que el binario nativo de better-sqlite3 se empaquete correctamente (no quede inutilizable dentro del asar).
- Acceso directo.
- Sistema de backup.

---

# 13. Roadmap posterior al MVP

Después de completar el núcleo de inventario (Fases 1 a 7), las siguientes fases estarán enfocadas en:

1. **Mejoras de experiencia de usuario** — refinar la interfaz existente (Productos, Movimientos, Dashboard) para la usuaria no técnica, sin agregar dominios nuevos.
2. **Sistema de backups y protección de datos locales** — respaldo del archivo `consultorio.db` (ver sección 8.2 y la carpeta `backups/`), dado que la aplicación es completamente local y sin servidor.
3. **Empaquetado y distribución de la aplicación** — consolidar la Fase 7 en un instalador estable para la doctora.

Las funcionalidades futuras descritas en la sección 11 (**pacientes, historia clínica, agenda y facturación**) quedan explícitamente fuera del MVP actual. No deben implementarse hasta una fase posterior autorizada, aunque el modelo de datos y la arquitectura por módulos (ver 5.2) ya estén preparados para incorporarlas.

## 13.1 Ventas y análisis económico

Ampliación de alcance autorizada tras completar las Fases 1–8 (no estaba prevista en la lista original de esta sección ni en la sección 11). Se documenta como dominio separado en **[VENTAS_SPEC.md](./VENTAS_SPEC.md)** — modelo de datos, reglas de negocio y fases de desarrollo — en vez de seguir extendiendo este archivo, para que consultar un tema puntual no requiera leer todo el documento del MVP de inventario.

---

# 14. Reglas para Claude Code

Antes de modificar código:

1. Revisar esta especificación.
2. Mantener la arquitectura definida, incluyendo la separación Main/Renderer descrita en la sección 4.
3. No agregar funcionalidades fuera del alcance sin autorización.
4. Evitar soluciones complejas para problemas simples.
5. Priorizar simplicidad y facilidad de uso.
6. Mantener separación entre interfaz, lógica y base de datos.
7. Nunca importar better-sqlite3 ni ningún módulo de Node.js desde `src/` (Renderer).
8. Toda nueva operación expuesta a la UI debe declararse explícitamente en `preload.js`, no exponer canales IPC genéricos.
9. Todo repository/service nuevo se crea dentro de `backend/modules/<dominio>/` (y su handler en `electron/ipc/<dominio>/`), nunca en una carpeta plana `repositories/`/`services/` (ver 5.2). No crear subcarpetas por capa dentro de un módulo salvo que ese módulo crezca lo suficiente para justificarlo.

---

# 15. Objetivo final

El resultado debe ser una aplicación:

- Simple.
- Rápida.
- Confiable.
- Fácil de usar.
- Fácil de instalar.
- Preparada para crecer.
- Sin dependencia de internet.
- Sin costos de operación.
