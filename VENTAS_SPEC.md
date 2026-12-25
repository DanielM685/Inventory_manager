# Ventas y Análisis Económico
## Especificación del dominio (documento complementario a PROYECT_SPEC.md)

> **Vigencia.** Este documento describe las ventas directas de productos, como en v0.1.0. Desde v0.2.0, los procedimientos, las unidades (`unidad` y `mL`), los productos «Solo procedimientos», los reportes combinados y la sección «Procedimientos y ventas» se definen en `PROCEDIMIENTOS_SPEC.md`. Si los dos se contradicen, manda `PROCEDIMIENTOS_SPEC.md`.

Este documento define el dominio **`sales`** (ventas y análisis económico), una ampliación consciente del alcance original del MVP (ver sección 13 de `PROYECT_SPEC.md`, que no contemplaba ventas). Se mantiene como archivo separado — en vez de seguir creciendo `PROYECT_SPEC.md` — para que consultar un tema puntual no requiera leer todo el documento del MVP de inventario.

Este documento asume conocida la arquitectura general descrita en `PROYECT_SPEC.md` (separación Main/Renderer, capas Service/Repository, organización por dominio, etc.) y solo detalla lo específico de ventas.

---

# 1. Descripción general

Además de gestionar inventario, la aplicación debe permitir que la doctora registre **ventas** de productos del inventario y obtenga información económica calculada automáticamente:

- Ventas realizadas.
- Dinero generado (ingresos).
- Ganancia obtenida (total y por producto).
- Productos más vendidos y productos más rentables.
- Resumen económico general (con filtro por rango de fechas).

**Fuera de alcance de esta primera versión** (explícitamente descartado, no implementar sin autorización posterior):

- Clientes/pacientes asociados a la venta.
- Folio o número de venta.
- Medios de pago.
- Descuentos (porcentuales o fijos) — el precio de cada línea es el monto exacto que la doctora indica al vender.
- Servicios médicos sin relación al inventario (las ventas son únicamente de productos existentes en inventario).
- Exportar reportes a CSV/Excel/PDF (deseable a futuro, no bloqueante).

---

# 2. Relación con la arquitectura existente

## 2.1 Qué se modifica y qué permanece intacto

**Se modifica (dominio `inventory`, existente):**
- `backend/database/database.js` — nueva migración `version: 2` (ver sección 3).
- `backend/modules/inventory/productRepository.js` — `insert`/`update` deben aceptar `cost_price` y `sale_price`.
- `backend/modules/inventory/inventoryService.js` — `createProduct`/`updateProduct` deben validar y pasar los dos campos nuevos.
- `backend/modules/inventory/movementRepository.js` — nueva función `remove(id)`. `movements` sigue siendo append-only para el uso normal de la app (sin UI ni IPC que la expongan); existe únicamente para que `salesService.js` pueda anular una venta (ver 4.4).
- `src/components/ProductForm.jsx` — dos campos nuevos (costo, precio de venta).
- Posiblemente `src/components/ProductTable.jsx` — mostrar precio/costo si se decide en la fase de UI.

**Permanece intacto (no se toca):**
- El esquema y repository de `movements` — sin columnas nuevas, sin que `inventory` sepa que `sales` existe (ver 2.2).
- La lógica transaccional de `registerEntry`/`registerExit` en `inventoryService.js`.
- La regla de que un producto con movimientos no puede eliminarse físicamente.
- El contrato IPC (`{success, data|message}`), el patrón de handlers por dominio, y el patrón de hooks/servicios del Renderer — se **reutilizan**, no se rediseñan.

## 2.2 Dependencia entre dominios (extensión a la sección 5.2 de PROYECT_SPEC.md)

Hasta ahora solo existía el dominio `inventory`, por lo que la sección 5.2 no definía qué pasa cuando un dominio nuevo necesita datos/operaciones de otro. Para `sales`, la convención es:

> **`backend/modules/sales/` puede importar directamente `productRepository` y `movementRepository` de `backend/modules/inventory/`. La dependencia es unidireccional: `inventory` nunca importa nada de `sales`, ni sabe que el dominio existe.**

Esto evita acoplar `movements`/`inventory` al concepto de "venta" (ver 2.3), y evita dependencias circulares entre dominios. Cuando exista un tercer dominio, esta misma regla aplica: puede depender de dominios existentes en una sola dirección, nunca en ciclo.

## 2.3 Cómo se distingue una salida por venta de otra salida

Una venta **genera** una salida de inventario (`movements.type = 'EXIT'`); no es un concepto distinto al de movimiento a nivel de stock. Pero puede haber salidas que no sean ventas (producto vencido, dañado, uso interno), así que hace falta poder diferenciarlas.

En vez de agregar una columna a `movements` (lo que acoplaría `inventory` a `sales`), cada línea de venta (`sale_items`) guarda una referencia al movimiento que generó (`movement_id`). Para saber si una salida del historial de Movimientos vino de una venta, se hace una consulta de lectura (`LEFT JOIN` desde `movements` hacia `sale_items`) — `movements` no necesita saber nada de ventas para que esto funcione.

---

# 3. Modelo de datos

Migración `version: 2` en `backend/database/database.js` (mismo mecanismo de `PRAGMA user_version` ya usado, sin herramientas externas — ver sección 8.3 de `PROYECT_SPEC.md`).

## 3.1 Cambios en `products`

```sql
ALTER TABLE products ADD COLUMN cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0);
ALTER TABLE products ADD COLUMN sale_price INTEGER NOT NULL DEFAULT 0 CHECK (sale_price >= 0);
```

- `cost_price`: costo de compra **actual**, editable libremente por la doctora desde el formulario de producto. No se rastrea por lote/entrada (el proveedor no cambia seguido); es un único valor vigente.
- `sale_price`: precio de venta **actual/sugerido**, también editable. Sirve como valor por defecto al registrar una venta, pero la doctora puede escribir un monto distinto por línea (ver 4.2).
- Montos siempre en **números enteros** (pesos colombianos, sin decimales) — mismo estilo que las columnas `quantity` existentes. No se usa `REAL` para evitar errores de redondeo en reportes financieros.

## 3.2 Tabla `sales`

```sql
CREATE TABLE sales (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_date   TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
```

- `sale_date`: fecha **de negocio** de la venta — la fija la doctora, por defecto hoy, editable para registrar ventas de días anteriores que se le hayan olvidado. La fija el `service`, no un `DEFAULT` de SQLite.
- `created_at`: momento real en que el registro se guardó en el sistema — automático e inmutable, igual que en el resto de la aplicación. **No se usa para las salidas de inventario vinculadas** (ver 4.3): el movimiento de stock siempre queda fechado con el momento real de registro, nunca con `sale_date`, aunque la venta sea retroactiva.
- No se guarda un total denormalizado; se calcula en consulta a partir de `sale_items` (evita que un total guardado se desincronice del detalle).

## 3.3 Tabla `sale_items`

```sql
CREATE TABLE sale_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id      INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id   INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  movement_id  INTEGER REFERENCES movements(id) ON DELETE RESTRICT,
  quantity     INTEGER NOT NULL CHECK (quantity > 0),
  unit_price   INTEGER NOT NULL CHECK (unit_price >= 0),
  unit_cost    INTEGER NOT NULL CHECK (unit_cost >= 0)
);

CREATE INDEX idx_sale_items_sale_id ON sale_items(sale_id);
CREATE INDEX idx_sale_items_product_id ON sale_items(product_id);
```

- `sale_id` con `ON DELETE CASCADE`: al anular una venta, sus líneas se borran automáticamente — las líneas no tienen significado propio sin la venta que las contiene (a diferencia de `movements`, que sí es un historial independiente).
- `product_id` con `ON DELETE RESTRICT`: igual que en `movements`, no se puede eliminar un producto que aparece en una venta histórica — prioriza trazabilidad.
- `movement_id`: vínculo de lectura hacia la salida de inventario que esta línea generó (ver 2.3). Con `ON DELETE RESTRICT` como red de seguridad — el orden de borrado al anular una venta garantiza que la línea se elimina (vía el `CASCADE` de `sale_id`) antes de borrar el movimiento (ver 4.4), así que este `RESTRICT` nunca debería dispararse en el flujo normal.
- `unit_price`: precio **al que se vendió esa línea**, escrito por la doctora en el momento (no una referencia viva a `products.sale_price`).
- `unit_cost`: costo **copiado automáticamente** de `products.cost_price` en el instante de crear la venta (snapshot, sin edición manual). Así los reportes de ventas pasadas no cambian si el costo del producto se actualiza después.
- Ganancia por línea = `(unit_price - unit_cost) * quantity` — se calcula en la consulta, no se almacena.

---

# 4. Reglas de negocio

## 4.1 Registrar una venta

Una venta puede contener **varias líneas** (varios productos, cada uno con su cantidad). Por cada línea:

1. El producto debe existir.
2. La cantidad debe ser mayor que 0.
3. La cantidad solicitada no puede superar el stock disponible (misma regla que `registerExit`, sección 9 de `PROYECT_SPEC.md`).
4. El precio de venta (`unit_price`) lo escribe la doctora (puede pre-cargarse con `products.sale_price` como sugerencia, pero es editable).
5. El costo (`unit_cost`) se copia automáticamente de `products.cost_price`, sin intervención manual.

## 4.2 Atomicidad

Registrar una venta con varias líneas debe ejecutarse en una **única transacción SQLite** (`db.transaction(...)`, mismo mecanismo que la sección 9 de `PROYECT_SPEC.md`). Por cada línea, dentro de la misma transacción:

1. Insertar el `movement` (`type = 'EXIT'`) vía `movementRepository` de `inventory`.
2. Descontar `products.quantity` vía `productRepository` de `inventory`.
3. Insertar el `sale_item` con su `movement_id`.

Si cualquier línea falla (ej. stock insuficiente en la segunda línea de una venta de tres productos), **toda la venta se revierte** — no puede quedar una venta con solo algunas líneas aplicadas.

## 4.3 Fecha de la venta vs. fecha del movimiento

`sale_date` (fecha de negocio, editable) y el `created_at` del `movement` generado (momento real de registro, siempre "ahora") son **independientes**. Si la doctora registra hoy una venta con `sale_date` de ayer, el movimiento de salida en el historial de Movimientos queda fechado **hoy** (cuándo se tocó realmente el stock), no ayer. Los reportes económicos de ventas usan `sale_date`; el historial de Movimientos sigue usando `created_at` como siempre.

## 4.4 Anular una venta

Una venta ya registrada **se puede eliminar directamente** (a diferencia de `movements`, que es deliberadamente append-only — ver sección 8 de `PROYECT_SPEC.md`). Es una decisión de negocio explícita: rompe la inmutabilidad únicamente para este dominio, no para movimientos en general.

Anular una venta es otra transacción, en este orden:

1. Se leen las líneas de la venta (`sale_items`) antes de borrar nada.
2. Por cada línea, restaura `products.quantity` (suma de vuelta la cantidad vendida).
3. Borra la `sale` — lo que borra sus `sale_items` en cascada.
4. Por cada línea, borra el `movement` vinculado (`movement_id`) — requiere una capacidad de borrado en `movementRepository` que hoy no existe. **Esta capacidad es de uso exclusivo de `salesService`**; nunca se expone como una operación general de "editar/borrar movimientos" en la pantalla de Movimientos. El principio de inmutabilidad se mantiene para movimientos manuales.

El orden entre los pasos 3 y 4 no es arbitrario: `sale_items.movement_id` tiene `ON DELETE RESTRICT`, así que un `movement` no se puede borrar mientras el `sale_item` que lo referencia siga existiendo. Hay que borrar la `sale` (y con ella, en cascada, el `sale_item`) **antes** de poder borrar el `movement`.

El resultado deja el stock y el historial de Movimientos **exactamente como si la venta nunca hubiera existido** — no se deja un registro de "venta anulada".

## 4.5 Validaciones

El sistema debe (mismo estándar que la sección 9 de `PROYECT_SPEC.md`):

- Evitar cantidades negativas o cero en las líneas de venta.
- Evitar vender más cantidad de la disponible en inventario.
- Evitar precios o costos negativos.
- Mostrar mensajes claros al usuario (reutilizar el contrato `{success, message}` ya existente).

Estas validaciones viven en `backend/modules/sales/salesService.js` — nunca en el repository ni en React.

---

# 5. Reportes y análisis económico

Consultas de solo lectura (mismo espíritu que `dashboardService.js` de `inventory`: sin SQL directo en el service, todo vía repository).

- **Resumen general**: ingresos, costo total, ganancia total — filtrable por rango de fechas (usando `sale_date`).
- **Productos más vendidos**: por cantidad vendida y por ingresos generados (ambas métricas, no solo una).
- **Productos más rentables**: por ganancia total acumulada y por margen — filtrable por rango de fechas. El margen se calcula por producto como `ganancia / ingresos` de ese producto en el rango filtrado (0 si el producto no generó ingresos, para evitar división por cero); se calcula en la consulta, no se almacena — mismo criterio que la ganancia por línea (ver 3.3). Implementado como una métrica más de `salesRepository.getTopProducts` (`metric: 'margin'`), junto a `quantity`/`revenue`/`profit`, seleccionando el `ORDER BY` desde una lista fija de columnas permitidas — nunca interpolando texto del caller en el SQL.
- **Indicadores de mayor interés para el día a día**: ingreso de hoy y ganancia total — estos se muestran también en el Dashboard existente (ver sección 6). El resto del detalle (filtros, listados completos) vive únicamente en la pestaña "Ventas".

---

# 6. Diseño de interfaz (alto nivel)

- **Pestaña nueva "Ventas"**, separada de "Movimientos" (no se fusionan).
- Formulario de registrar venta: selección de fecha (default hoy), una o varias líneas de producto + cantidad + precio, con el costo resuelto automáticamente y sin mostrarse como campo editable.
- Historial de ventas con opción de anular.
- Reportes (resumen, más vendidos, más rentables) con filtro de rango de fechas, dentro de la misma pestaña "Ventas" o una subsección de ella.
- El Dashboard existente (`src/pages/Dashboard.jsx`) se extiende con dos indicadores: ingreso de hoy y ganancia total — sin gráficos, mismo estilo que los indicadores actuales de inventario.

---

# 7. Fases de desarrollo propuestas

1. **Modelo de datos** — migración `version: 2` en `database.js` (ALTER `products`, `CREATE TABLE sales`, `CREATE TABLE sale_items`).
2. **Backend `inventory` (extensión)** — `productRepository`/`inventoryService` aceptan `cost_price`/`sale_price`.
3. **Backend `sales` (nuevo)** — `backend/modules/sales/salesRepository.js` + `salesService.js` (crear venta, anular venta, consultas de reportes).
4. **IPC** — `electron/ipc/sales/salesHandlers.js`, expuesto en `preload.js` bajo `window.api.sales.*`.
5. **Frontend — Productos (extensión)** — `ProductForm.jsx` con los dos campos nuevos.
6. **Frontend — Ventas (nuevo)** — pestaña, formulario de venta, historial, reportes.
7. **Dashboard (extensión)** — dos indicadores económicos nuevos.
8. **UX** — mismos estándares de la Fase 6 original de `PROYECT_SPEC.md` (estados de carga, mensajes claros, consistencia visual) aplicados al nuevo módulo.

---

# 8. Reglas para Claude Code (extensión a la sección 14 de PROYECT_SPEC.md)

Además de las reglas ya vigentes:

1. `backend/modules/sales/` puede importar `productRepository`/`movementRepository` de `backend/modules/inventory/`; `inventory` nunca importa de `sales` (ver 2.2).
2. No agregar columnas relacionadas con ventas a `movements` — la vinculación se hace desde `sale_items.movement_id`, nunca al revés.
3. El borrado de `movements` (necesario para anular una venta) solo se implementa dentro de `salesService.js`; no exponer una operación genérica de editar/borrar movimientos en la UI de Movimientos.
4. Montos siempre como `INTEGER` (pesos enteros) — nunca `REAL` para dinero.
5. `unit_price` y `unit_cost` de `sale_items` son snapshots al momento de la venta — nunca leer `products.sale_price`/`cost_price` para mostrar el detalle de una venta ya registrada.
