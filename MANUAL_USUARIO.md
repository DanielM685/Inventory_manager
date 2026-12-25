# Manual de uso — Inventario Consultorio

Guía para usar la aplicación de inventario del consultorio. No necesitas conocimientos técnicos para seguirla.

> **Importante:** no escribas nombres, cédulas, teléfonos ni ningún otro dato de pacientes en los nombres de productos, procedimientos o procedimientos frecuentes. Esos nombres son solo para organizar el inventario y el catálogo del consultorio.

---

## 1. Instalar la aplicación

Este paso solo se hace **una vez** (la primera vez que se usa la aplicación en el computador, o cuando se instale una versión nueva).

1. Te entregarán un archivo llamado **`inventario-consultorio-0.2.0-setup.exe`**. Guárdalo donde lo puedas encontrar fácil (por ejemplo, en "Descargas" o el Escritorio).
2. Haz **doble clic** sobre ese archivo para iniciar la instalación.
3. Es posible que Windows muestre una advertencia azul que dice **"Windows protegió su PC"** (esto pasa porque la aplicación es nueva y todavía no tiene una firma digital registrada — es normal y esperado, no significa que algo esté mal). Para continuar:
   - Haz clic en **"Más información"**.
   - Luego haz clic en el botón **"Ejecutar de todas formas"**.
4. La instalación ocurre sola, sin más ventanas ni preguntas — no hace falta elegir carpetas ni hacer clic en "Siguiente" varias veces. En unos segundos termina.
5. **No se pide contraseña de administrador**: la aplicación se instala solo para tu usuario de Windows.
6. Al terminar, se crean automáticamente:
   - Un ícono de **Inventario Consultorio** en el Escritorio.
   - Un acceso en el Menú Inicio de Windows.

Con esto la instalación queda lista. Puedes borrar el archivo `setup.exe` si quieres — ya no se necesita, la aplicación quedó instalada en el computador.

> **¿Vas a instalar una versión nueva más adelante?** Puedes hacerlo tranquilamente siguiendo estos mismos pasos: la información del consultorio (productos, movimientos, procedimientos, ventas y copias de seguridad) **no se borra** al instalar una actualización. Si vienes de la versión 0.1.0, la primera vez que abras la versión 0.2.0 la aplicación crea sola una copia de seguridad antes de actualizar los datos (ver la sección 8).

---

## 2. Abrir la aplicación

Haz doble clic en el ícono **Inventario Consultorio** del Escritorio, o búscalo en el Menú Inicio de Windows.

La aplicación se abre en una ventana con cinco pestañas en la parte de arriba:

```
Dashboard   Productos   Movimientos   Procedimientos y ventas   Copias de seguridad
```

Haz clic en cualquiera de esas pestañas para cambiar de pantalla. Puedes tenerla abierta todo el día sin problema.

La pestaña **Procedimientos y ventas** tiene cuatro vistas, que se eligen en una fila de pestañas más pequeña debajo del título:

1. **Procedimientos** (la que se abre primero)
2. **Venta de productos**
3. **Procedimientos frecuentes**
4. **Reportes**

Haz clic en cada una para cambiar de vista. Al cambiar de pestaña o de vista se descarta lo que estés escribiendo sin guardar, igual que pasa al cambiar de sección.

---

## 3. Crear un producto

Los productos son los insumos y artículos del consultorio. Pueden ser cosas que usas en procedimientos, cosas que vendes sueltas, o las dos cosas.

1. Ve a la pestaña **Productos**.
2. Haz clic en el botón **"Nuevo producto"** (arriba a la derecha).
3. Completa:
   - **Nombre** (obligatorio, por ejemplo "Guantes de nitrilo").
   - **Categoría** (opcional, por ejemplo "Bioseguridad").
   - **Unidad**: elige **Unidad** o **mL** (ver más abajo cómo elegir).
   - **Cantidad inicial**: cuántas unidades tienes ahora (o cuántos mL, si elegiste mL).
   - **Cantidad mínima**: a partir de qué cantidad quieres que la aplicación te avise que se está agotando.
   - **Costo de compra**: cuánto te cuesta cada unidad (o cada mL), en pesos sin decimales.
   - **También se vende suelto**: esta casilla **viene desmarcada**. Márcala solo si el producto también se vende directo a un paciente o cliente. Si la marcas, aparece **Precio de venta** (o **Precio de venta por mL** si elegiste mL).
4. Haz clic en **"Crear producto"**.

El producto aparece de inmediato en la lista. Verás un mensaje verde confirmando que se creó correctamente con su nombre.

> **Recuerda:** no uses nombres de pacientes en el campo **Nombre**. Si necesitas distinguir dos productos parecidos, usa una característica del producto, no el nombre de una persona.

### Unidad: Unidad o mL

Elige la unidad con cuidado, porque el stock y la ganancia dependen de ella:

- Si el producto **se gasta entero** (una jeringa, un guante, una bolsa de solución salina que se usa completa), elige **Unidad**.
- Elige **mL** solo para **frascos que se comparten entre varias dosis** (por ejemplo, un frasco de vitamina C del que sacas varios mL para distintos procedimientos).

La razón es el redondeo: con mL, el costo se guarda **por cada mL** y se redondea al peso más cercano. Si el frasco cuesta más de $0, el mínimo que se guarda es **$1 por mL**, para no confundirlo con un producto sin costo.

- Ejemplo: un frasco de 30 mL que cuesta $35.000 da $1.166,67 por mL; la aplicación guarda **$1.167 por mL**.
- Ejemplo: un frasco o bolsa de 1000 mL que cuesta $4.500 da $4,5 por mL; la aplicación guarda **$5 por mL**.
- Si el costo del frasco es $0, se guarda $0 por mL.

Esa diferencia de centavos en un frasco es pequeña, pero en productos muy baratos por mL pesa más. Por eso lo que se gasta entero conviene cargarlo por **Unidad**.

### "Calcular desde el frasco" (solo para productos en mL)

Cuando eliges **Unidad: mL**, en el formulario aparece una ayuda llamada **"Calcular desde el frasco"**:

1. Escribe el **Costo del frasco** (en pesos enteros).
2. Escribe los **mL por frasco** (un número entero mayor que 0).

No hay ningún botón "Calcular": el costo por mL se calcula automáticamente **al escribir los datos del frasco** y se rellena el campo **Costo de compra por mL**. Debajo verás si hubo redondeo, si se aplicó el mínimo de $1 por mL o si el costo quedó exacto. El costo del frasco y los mL **no se guardan**; solo se guarda el costo por mL que queda en el campo. Si prefieres escribir el costo por mL directamente en **Costo de compra por mL**, también se acepta (en pesos enteros).

Si los datos no son válidos, verás: **"Ingresa el costo en pesos enteros (0 o más) y los mL como entero mayor que 0."**

### Sobrantes de un frasco

Si de un frasco de 10 mL usas 7 mL y descartas 3 mL, el stock puede quedar mostrando 3 mL que ya no tienes. Tienes dos opciones:

1. **Recomendada:** anota 10 mL en el procedimiento. Así el costo incluye lo que se descartó y el stock queda cuadrado.
2. Anota solo 7 mL en el procedimiento y registra después una **salida manual** de 3 mL en Movimientos. Esa salida no entra en la ganancia.

### Precios y costos

- Los montos se manejan en **pesos, sin decimales**.
- Puedes cambiar el **Costo de compra**, el **Precio de venta** y la opción **También se vende suelto** cuando quieras al editar el producto.
- Cuando registras una venta o un procedimiento, la aplicación guarda el precio y el costo de ese momento. Por eso, cambiar un precio o un costo después **no modifica** las ventas ni los procedimientos que ya se registraron.
- Si un producto tiene costo $0, debajo de su nombre aparece **"Sin costo"** en la tabla de productos, como recordatorio de que te falta cargar ese dato.

### "También se vende suelto" y "Solo procedimientos"

- La casilla **"También se vende suelto"** viene **desmarcada** al crear un producto nuevo, porque la mayoría de los insumos se usan en procedimientos.
- Si no la marcas, el producto no aparece en la vista **Venta de productos** y en la tabla de Productos se muestra **"Solo procedimientos"** en la columna de precio.
- Si la marcas y dejas el precio en 0, la tabla muestra **"$0"**: el producto sí se vende suelto, pero el precio se escribe en cada venta.
- Un producto que se vende suelto también se puede usar como insumo en un procedimiento.
- Cambiar esta opción después no afecta las ventas ya registradas: se pueden seguir consultando y anulando.

### Editar un producto

Haz clic en **"Editar"** junto al producto. Puedes cambiar el nombre, la categoría, la cantidad mínima, el costo de compra, el precio de venta y la opción **"También se vende suelto"**.

> **Importante:** desde aquí **no se puede cambiar la cantidad actual** de un producto. Eso se hace únicamente registrando una entrada o una salida (ver más abajo) — así el historial de movimientos siempre coincide con el stock real.

La **Unidad** solo se puede cambiar si el producto **no tiene existencias (cantidad 0) ni movimientos registrados**. Si tiene existencias, la unidad aparece como texto fijo y no se puede modificar. Si la cantidad es 0 pero ya tiene movimientos, el selector se ve, pero al guardar la aplicación responde: **"No se puede cambiar la unidad: el producto ya tiene existencias o movimientos. Crea un producto nuevo con la unidad correcta."**

Al cambiarla verás el aviso **"Si este producto está en un procedimiento frecuente, revisa allí la cantidad."**, porque esa cantidad pasaría a contarse en la unidad nueva.

#### Cómo pasar a mL un producto antiguo

Si tienes un producto creado por **Unidad** que en realidad usas por mL (por ejemplo, 3 frascos de 10 mL), no cambies su unidad: crea uno nuevo.

1. Crea un producto nuevo, por ejemplo "Vitamina C (mL)", con **Unidad: mL** y **Cantidad inicial: 30** (los 3 frascos de 10 mL).
2. Ve a **Movimientos** y registra una **salida** de 3 en el producto antiguo.
3. Edita el producto antiguo y cámbiale el nombre, por ejemplo a "Vitamina C (no usar)".

Si el producto antiguo **no tiene movimientos**, basta con eliminarlo y crear el nuevo directamente en mL.

El producto antiguo queda en 0 y seguirá apareciendo como **"Agotado"** en "Productos con stock bajo", porque la aplicación avisa cuando la cantidad está en el mínimo o por debajo. No se puede archivar ni ocultar sin eliminar; por eso conviene dejar claro en su nombre que ya no se usa.

### Eliminar un producto

Haz clic en **"Eliminar"** y confirma. Aparecerá el aviso **"¿Eliminar …?"** con **"Esta acción no se puede deshacer."** y el botón **"Eliminar"**.

- Si el producto **ya tiene movimientos registrados** (entradas o salidas), la aplicación no lo dejará eliminar y te dirá: **"No se puede eliminar: el producto tiene movimientos registrados en su historial."** Esto es intencional, para no perder el historial.
- Si el producto está en un **procedimiento frecuente**, tampoco se puede eliminar y verás: **"No se puede eliminar: el producto está en uso, por ejemplo en un procedimiento frecuente."** Quítalo primero del frecuente.

### Buscar un producto

Escribe en el cuadro **"Buscar por nombre..."** de la pestaña Productos; la lista se filtra mientras escribes.

---

## 4. Registrar una entrada de stock

Usa esto cuando **llega mercadería nueva** (compraste más guantes, gasas, frascos, etc.).

1. Ve a la pestaña **Movimientos**.
2. En la sección **"Registrar movimiento"**, busca el recuadro **"Registrar entrada"**:
   - Selecciona el **Producto**. En la lista verás el stock actual (por ejemplo, "10 mL" o "14").
   - Escribe la **Cantidad** que ingresó. Si el producto es de mL, la etiqueta dice **"Cantidad (mL)"**.
   - Haz clic en **"Guardar entrada"**.
3. Verás un mensaje confirmando el producto, la cantidad y el stock resultante.

La cantidad del producto se actualiza automáticamente — no necesitas ir a editarlo.

---

## 5. Registrar una salida de stock

Usa esto cuando **se usa o se entrega** un producto fuera de un procedimiento o una venta (se gastó, se descartó, se le dio a alguien, etc.).

1. Ve a la pestaña **Movimientos**.
2. En el recuadro **"Registrar salida"**:
   - Selecciona el **Producto**.
   - Escribe la **Cantidad** que salió (o **Cantidad (mL)** si es de mL).
   - Haz clic en **"Guardar salida"**.

Si intentas sacar más cantidad de la que hay disponible, la aplicación te avisará y no dejará registrar la salida — así el inventario nunca queda en números negativos. El aviso empieza con **"No hay stock suficiente."** e indica lo disponible y lo solicitado.

Las salidas manuales **no entran en la ganancia** de los reportes. Si usaste un insumo en un procedimiento, regístralo en el procedimiento (sección 6), no aquí.

Más abajo, en la misma pantalla, puedes ver el **"Historial de movimientos"**: producto, tipo (Entrada o Salida), cantidad y fecha. El historial se muestra por páginas con **"Anterior"** y **"Siguiente"**.

Si un movimiento salió de un procedimiento o de una venta, debajo del nombre del producto verás de dónde salió:

- **"Procedimiento: …"** seguido del nombre del procedimiento.
- **"Venta de productos"** cuando salió de una venta directa.

Los movimientos manuales no llevan esa segunda línea.

---

## 6. Procedimientos y ventas

La pestaña **"Procedimientos y ventas"** reúne cuatro vistas: **Procedimientos**, **Venta de productos**, **Procedimientos frecuentes** y **Reportes**.

### 6.1 Registrar un procedimiento

Un procedimiento es algo que hiciste y cobraste: un nombre, una fecha, el precio total cobrado y los insumos que gastaste. Los insumos no llevan precio individual: se descuentan del stock y su costo se usa para calcular la ganancia.

1. Ve a la pestaña **Procedimientos y ventas** y quédate en la vista **"Procedimientos"**.
2. En el formulario **"Registrar procedimiento"**:
   - Escribe el **Procedimiento** (el nombre; por ejemplo, "Sueroterapia" o "Valoración"). Puedes elegir uno de tus frecuentes en las sugerencias del campo.
   - Revisa la **Fecha** (por defecto aparece el día actual). Puedes cambiarla por otra fecha.
   - Escribe el **Precio cobrado** (obligatorio, en pesos sin decimales).
3. Agrega los insumos usados (si hubo):
   - Haz clic en **"+ Agregar insumo"**.
   - Elige el producto en **Insumo**. La lista muestra el stock disponible entre paréntesis y la unidad.
   - Escribe la **Cantidad** (un número entero mayor que 0). Al lado verás la unidad del producto (`mL` cuando corresponde).
   - Revisa el **Costo** de la línea y el total **"Costo de insumos"**.
   - Si necesitas otra línea, haz clic de nuevo en **"+ Agregar insumo"**. Un producto ya elegido no se ofrece en otra línea. Para quitar una línea, haz clic en **"Quitar"**.
   - Si no usaste insumos, deja el aviso **"Sin insumos. Agrégalos si el procedimiento gastó productos."** tal como está.
4. Revisa **"Ganancia estimada"** (lo cobrado menos el costo de los insumos). Debajo dice **"No incluye honorarios ni otros gastos."**
5. Haz clic en **"Guardar procedimiento"**.
6. Verás un mensaje verde con el nombre y el precio registrado.

Detalles importantes del formulario:

- **El precio es obligatorio.** Si lo dejas vacío verás: **"El precio es obligatorio. Escribe 0 si fue una cortesía."** El precio 0 sí se acepta, pero hay que escribirlo a propósito.
- **Cortesía:** si escribes **0** en Precio cobrado, aparece el aviso **"Se registrará como cortesía: descuenta insumos y no suma ingresos."** Una cortesía sí gasta los insumos del inventario y su costo resta en la ganancia. En el historial queda marcada como **"Cortesía"**.
- **Valoración sin insumos:** deja los insumos vacíos, escribe el precio y guarda. Funciona aunque todavía no tengas productos registrados en Productos.
- **Stock insuficiente:** si pides más cantidad de la que hay, debajo de la línea aparece en rojo **"Stock insuficiente: disponible …, solicitado …."** (o el mensaje del mismo tipo al guardar) y no se guarda nada. Lo que escribiste no se borra para que lo corrijas.
- **Costo faltante:** si el producto tiene costo $0, debajo de la línea aparece en ocre **"Sin costo de compra: la ganancia se verá más alta de lo real."** El costo faltante **no impide** guardar el procedimiento.
- **Un producto no se puede repetir** en dos líneas del mismo procedimiento.

#### Elegir un procedimiento frecuente

Si escribes un nombre que coincide con un **procedimiento frecuente** (aunque cambien mayúsculas, tildes o espacios), la aplicación lo reconoce:

- Si todavía no tocaste los insumos ni el precio, **copia automáticamente** los insumos habituales y, si el frecuente tiene, su precio sugerido. El precio sugerido rellena **Precio cobrado** y lo puedes cambiar.
- Si la aplicación cargó sola los insumos y el precio de un frecuente y no los tocaste, al cambiar el nombre por otro que no coincide con ningún frecuente **se retiran** esos insumos y ese precio, para que no queden por error en otro procedimiento. Si ya habías tocado algo, no se borra nada.
- Si ya tocaste los insumos o el precio, la aplicación **no sobrescribe** lo que escribiste. Verás el aviso de que es un procedimiento frecuente y el botón **"Cargar insumos habituales"**. Haz clic ahí solo si quieres reemplazar tus líneas y el precio por los del frecuente.
- Puedes ajustar los insumos o el precio para esa atención. Esos cambios **no modifican** el procedimiento frecuente.
- Si el nombre no coincide con ningún frecuente, aparece la casilla **"Guardar como procedimiento frecuente"**. Si la marcas, al guardar el procedimiento también se crea el frecuente con sus insumos (y con ese precio como precio sugerido si fue mayor que 0; si fue cortesía, el frecuente queda sin precio sugerido). Si ya existía, no se duplica.

#### Historial y anulación de procedimientos

Debajo del formulario está el **"Historial de procedimientos"**, con las columnas **Fecha**, **Procedimiento**, **Insumos**, **Cobrado**, **Ganancia** y las acciones. Se muestra por páginas.

- Debajo del nombre pueden aparecer **"Cortesía"** y **"Falta un costo"**.
- Una ganancia negativa se ve en rojo y con signo menos.
- Para ver qué insumos se usaron, haz clic en **"Ver detalle"** (y en **"Ocultar detalle"** para cerrarlo). Verás **Insumo**, **Cantidad**, **Costo unitario** y **Costo**. Si no usó insumos dice: **"Este procedimiento no usó insumos."**
- Para anular un procedimiento, haz clic en **"Anular"**. Aparece una confirmación con el título, por ejemplo, **"¿Anular … del … por …?"**, el texto **"Los insumos volverán al inventario."** y los botones **"Anular procedimiento"** y **"Conservar procedimiento"**.
- Si confirmas, el stock de los insumos vuelve al inventario, el procedimiento y sus movimientos se borran, y verás el mensaje **"Procedimiento anulado correctamente. Los insumos volvieron al inventario."** Los procedimientos frecuentes no cambian.
- Un procedimiento ya registrado **no se puede editar**: si te equivocaste, anúlalo y regístralo de nuevo.

### 6.2 Procedimientos frecuentes

Los procedimientos frecuentes son una guía que creas y editas tú: un nombre, un precio sugerido opcional y los insumos que sueles usar. Sirven para registrar más rápido.

#### Crear un procedimiento frecuente

1. En **Procedimientos y ventas**, abre la vista **"Procedimientos frecuentes"**.
2. Haz clic en **"Nuevo frecuente"**.
3. En el formulario **"Nuevo procedimiento frecuente"**:
   - Escribe el **Nombre**.
   - Escribe el **Precio sugerido (opcional)**. Déjalo vacío si el precio varía: en la lista se verá **"—"**. Si suele ser cortesía, escribe 0 y en la lista se verá **"$0"**. La ayuda dice: **"Déjalo vacío si varía. Usa 0 si suele ser de cortesía."**
   - Agrega los **Insumos habituales** con **"+ Agregar insumo"**, el producto y la **Cantidad**. Puedes dejarlo **"Sin insumos"** (por ejemplo, una valoración). No se muestra stock ni costo aquí: son solo una guía.
4. Haz clic en **"Crear frecuente"**.
5. Verás un mensaje verde confirmando que se creó.

Si todavía no tienes frecuentes, verás: **"Guarda aquí los procedimientos que más haces, con sus insumos habituales, para registrarlos más rápido."**

#### Editar un frecuente

1. En la lista **"Procedimientos frecuentes"** (columnas **Nombre**, **Precio sugerido**, **Insumos**), haz clic en **"Editar"** junto al frecuente.
2. En **"Editar procedimiento frecuente"** cambia lo que necesites y haz clic en **"Guardar cambios"**.

Los procedimientos frecuentes son una guía: **no revisan el stock** ni cambian los montos ni los insumos de los procedimientos ya registrados. Al guardar:

- Si cambias los insumos, el frecuente queda con la lista nueva completa; los procedimientos ya registrados conservan sus insumos.
- Si cambias el precio sugerido, los procedimientos ya registrados conservan su precio cobrado.
- **Si cambias el nombre, también cambia el nombre en los procedimientos ya registrados** con ese nombre (sin cambiar montos ni cantidades), y en Reportes siguen agrupados en una sola fila. Mientras editas el nombre verás el aviso **"El nombre también cambiará en los procedimientos ya registrados."**
- Dos frecuentes no pueden tener el mismo nombre aunque cambien solo mayúsculas, tildes o espacios. Verás: **"Ya existe el procedimiento frecuente"** seguido del nombre que ya existe.

#### Eliminar un frecuente

1. Haz clic en **"Eliminar"** junto al frecuente.
2. Confirma en el diálogo **"¿Eliminar …?"** con el texto **"Los procedimientos ya registrados no cambian."** y el botón **"Eliminar"**.

Al eliminar un frecuente, el historial y los reportes de los procedimientos ya registrados quedan igual. Un producto que está en un frecuente no se puede eliminar desde Productos (ver la sección 3).

### 6.3 Venta de productos

En la vista **"Venta de productos"** registras la venta directa de productos. Solo aparecen los productos que tienen marcada la casilla **"También se vende suelto"**.

Si ningún producto la tiene marcada, verás: **"Ningún producto se vende suelto todavía."** Para ofrecer uno aquí, ve a **Productos**, edita el producto y marca **"También se vende suelto"**. Si todavía no hay productos, verás **"No hay productos registrados todavía."**

1. Abre la vista **"Venta de productos"**.
2. En el recuadro **"Registrar venta"**:
   - Revisa la **Fecha de la venta** (por defecto aparece el día actual).
   - Selecciona el **Producto**. Al seleccionarlo, se llena el **Precio de venta** con el precio actual del producto; puedes ajustarlo si hace falta.
   - Escribe la **Cantidad**. Al lado se muestra la unidad cuando el producto es de mL.
   - Si la venta incluye más productos, haz clic en **"+ Agregar producto"**. Para quitar una línea, haz clic en **"Quitar"**.
   - Revisa el **Total** y haz clic en **"Guardar venta"**.
3. Verás un mensaje confirmando que la venta quedó registrada.

Al guardar la venta, la aplicación descuenta automáticamente del inventario las cantidades vendidas.

Avisos de cada línea:

- Si escribes precio 0: **"Esta línea se venderá a $0."** Se puede guardar.
- Si el producto tiene costo $0: **"Sin costo de compra: la ganancia se verá más alta de lo real."**

#### Historial de ventas y anulación

Debajo del formulario está el **"Historial de ventas"**, con **Fecha**, **Productos** y **Total**. Se muestra por páginas.

- Para ver las líneas de una venta, haz clic en **"Ver detalle"** (y en **"Ocultar detalle"** para cerrarlo). Verás **Producto**, **Cantidad**, **Precio unitario** y **Subtotal**.
- Para anular una venta, haz clic en **"Anular"**. La confirmación muestra el título **"¿Anular la venta del … por …?"**, el texto **"El stock se restaurará."** y los botones **"Anular venta"** y **"Conservar venta"**.
- Si confirmas, la aplicación restaura el stock de los productos de esa venta y verás **"Venta anulada correctamente. El stock fue restaurado."**
- Un producto que después dejó de venderse suelto puede conservar ventas antiguas, que se pueden consultar y anular sin problema.

### 6.4 Reportes

En la vista **"Reportes"** tienes el resumen de procedimientos y ventas juntos.

1. Usa **Desde** y **Hasta** para filtrar por fechas. Si dejas los campos vacíos, se muestra todo el historial (el texto de ayuda dice **"Deja los campos vacíos para ver todo el historial."**).
2. Si eliges una fecha **Desde** posterior a **Hasta**, la aplicación muestra el error **"La fecha inicial no puede ser posterior a la fecha final."** y no muestra cifras del rango anterior.

La vista tiene estas partes, de arriba abajo:

- **"Resumen del periodo"**: **"Ingresos totales"** (procedimientos y ventas), **"Costo total"** (insumos y productos vendidos), **"Ganancia total"** y **"Margen"** (sobre ingresos totales). Debajo de la ganancia dice **"No incluye honorarios ni otros gastos."** La ganancia es lo cobrado menos el costo de insumos y productos vendidos; las salidas manuales no entran.
- **"Desglose"**: tabla con las filas **Procedimientos**, **Venta de productos** y **Total**, y las columnas **Concepto**, **Registros**, **Ingresos**, **Costo** y **Ganancia**. Procedimientos más Venta de productos da el Total en cada columna.
- **"Procedimientos"**: **"Realizados"** (en el periodo), **"Ticket promedio"** (dice **"Incluye cortesías"**) y **"Cortesías"** (con **"precio $0"** debajo; se muestra como _número · costo $…_).
  - El **Ticket promedio** es el ingreso por procedimientos dividido entre **todos** los procedimientos del periodo, incluidas las cortesías, redondeado al peso. No incluye las ventas de productos. Si no hay procedimientos muestra **"—"**.
  - Como las cortesías bajan el ticket promedio, siempre se muestra al lado cuántas hubo y cuánto costaron.
- **Aviso de costos faltantes**: si hay alguno, aparece un recuadro ocre que dice cuántos procedimientos y cuántas ventas del periodo tienen algún costo faltante. La ganancia se ve más alta de lo real porque esos productos tenían costo $0 al registrar.
- **"Procedimientos más realizados"**: columnas **Procedimiento**, **Veces**, **Ingresos**, **Costo**, **Ganancia** y **Margen**. Puedes cambiar el orden con **"Ordenar por veces"**, **"Ordenar por ingresos"**, **"Ordenar por ganancia"** o **"Ordenar por margen"**. Debajo del nombre se indica cuántas cortesías hubo.
- **"Insumos usados en procedimientos"**: columnas **Insumo**, **Cantidad**, **Procedimientos** y **Costo**. Puedes ordenar con **"Ordenar por costo"** o **"Ordenar por número de procedimientos"**. No se puede ordenar por cantidad porque mezclaría mL con unidades. Si un insumo tenía costo $0 al usarse, aparece **"Falta un costo"** debajo del nombre.
- **"Productos vendidos"**: solo las ventas directas, con **Producto**, **Cantidad**, **Ingresos**, **Ganancia** y **Margen**. Puedes ordenar con **"Ordenar por cantidad vendida"**, **"Ordenar por ingresos"**, **"Ordenar por ganancia"** o **"Ordenar por margen"**.
- Cada tabla muestra hasta 100 filas. Si llega a ese número, debajo dice **"Se muestran los primeros 100"**: elige un rango de fechas más corto para ver el resto.

**Qué significa "—":** un valor que no se puede calcular se muestra como **"—"**, nunca como 0. Por ejemplo, el ticket promedio o el margen aparecen como **"—"** cuando no hay procedimientos o ventas en el rango, o cuando no hay ingresos para calcular el margen (por ejemplo, si solo hay cortesías). En la lista de frecuentes, **"—"** en Precio sugerido significa que ese frecuente no tiene precio sugerido.

### 6.5 Costos faltantes

Un producto sin costo de compra (costo $0) hace que la ganancia se vea más alta de lo real. La aplicación te avisa en varios lugares sin bloquear el registro:

1. Al elegir el producto en un procedimiento o una venta: **"Sin costo de compra: la ganancia se verá más alta de lo real."**
2. En la tabla de Productos: **"Sin costo"** debajo del nombre.
3. En el historial de procedimientos: **"Falta un costo"** debajo del nombre.
4. En Reportes: cuántos procedimientos y ventas del periodo tienen algún costo faltante.

Un insumo recibido gratis también cuenta como costo faltante, porque la aplicación no puede distinguirlo de uno al que le falta el costo. **Cargar el costo después no corrige los registros ya guardados:** para corregirlos hay que anular el procedimiento o la venta y registrarlo de nuevo. El costo se guarda en el momento en que registras.

### 6.6 Qué incluye la ganancia

La ganancia es **lo cobrado menos el costo de los insumos usados y de los productos vendidos**. En todos los totales de ganancia se aclara: **"No incluye honorarios ni otros gastos."**

- No incluye honorarios, arriendos, servicios, transporte ni otros gastos del consultorio.
- Las salidas manuales de inventario no entran en la ganancia.
- Las cortesías restan su costo de la ganancia, porque descuentan insumos y no suman ingresos.

---

## 7. Revisar el Dashboard

La pestaña **Dashboard** es la pantalla principal — te da un vistazo rápido del estado del inventario y del día sin tener que buscar nada:

- **Ingreso de hoy**: lo cobrado hoy por procedimientos y ventas de productos.
- **Ganancia total**: lo cobrado menos el costo de insumos y productos vendidos en todo el historial. Debajo dice **"Sin honorarios ni otros gastos"**.
- **Productos con stock bajo**: cuántos productos están en su cantidad mínima o por debajo.
- **Productos registrados**: cuántos productos distintos tienes cargados.
- **Productos con stock bajo** (lista): cada producto con su cantidad actual y su mínima (por ejemplo, "1 de 3" o "5 mL de 30 mL"), con las etiquetas **"Agotado"** o **"En el mínimo"** cuando corresponde, y una barra dorada que muestra cuánto queda. Los más urgentes aparecen primero. Si hay más de ocho, puedes ver todos con **"Ver los … productos"** y volver con **"Ver menos"**.
- **Últimos movimientos**: las últimas entradas y salidas registradas. Al lado del título verás cuántos hubo **"en los últimos 7 días"**. Si el movimiento salió de un procedimiento o de una venta, debajo del producto se indica **"Procedimiento: …"** o **"Venta de productos"**.

Si todo está bien, la lista de stock bajo dice que todos los productos están por encima de su cantidad mínima. Si no hay productos registrados, el Dashboard te invita a crearlos en la pestaña **Productos**. Si hay un error de carga, puedes intentar de nuevo con **"Reintentar"**.

---

## 8. Copias de seguridad (backup)

La información del consultorio es importante — por eso conviene respaldarla.

**La aplicación crea una copia automática como máximo una vez al día**, cada vez que la abres (no tienes que hacer nada para eso). Se conservan las 30 copias más recientes, contando automáticas y manuales.

### Crear una copia manual

1. Ve a la pestaña **"Copias de seguridad"**.
2. En el recuadro **"Copia manual"**, haz clic en **"Crear copia de seguridad ahora"**.
3. Espera el mensaje de confirmación con el nombre del archivo creado (algo como `backup_2026-12-24_204009.db`).

### Ver las copias disponibles

En **"Copias disponibles"** verás la lista de copias guardadas por la aplicación, con su fecha, tamaño y el botón **"Restaurar"**.

### Restaurar una copia desde la lista

1. En **"Copias disponibles"**, haz clic en **"Restaurar"** en la copia que quieras recuperar.
2. La aplicación te pedirá confirmación. El mensaje avisa que se creará una copia de seguridad de los datos actuales antes de reemplazarlos y que la aplicación se reiniciará automáticamente.
3. Si confirmas, la copia se restaura, se crea una copia previa de seguridad y la aplicación se reinicia para abrir los datos restaurados.

### Restaurar desde un archivo externo

Si tienes una copia guardada en otro lugar (por ejemplo, un USB) o quieres recuperar la copia previa a la actualización:

1. En **"Otras acciones"**, haz clic en **"Restaurar desde archivo…"**.
2. Confirma el mensaje (también avisa que se creará una copia de seguridad de los datos actuales y que la aplicación se reiniciará automáticamente).
3. Elige el archivo de copia (`.db`) que quieras restaurar.
4. Si el archivo es válido, la aplicación lo restaura y se reinicia.

Si el archivo no es una copia válida de esta aplicación, verás un mensaje de error y tus datos actuales no cambiarán. Por ejemplo: **"El archivo seleccionado no es una base de datos válida de esta aplicación."**, **"El archivo seleccionado está dañado (falló la verificación)."** o **"El archivo fue creado por una versión más nueva de la aplicación."**

### Guardar una copia en otro disco

Para guardar una copia en otra ubicación (por ejemplo, un USB o una carpeta de respaldo):

1. En **"Otras acciones"**, haz clic en **"Guardar copia en otro disco…"**.
2. Elige la carpeta y el nombre del archivo.
3. La aplicación guardará una copia de la base de datos en esa ubicación y te mostrará la ruta donde quedó guardada.

### La copia previa a la actualización

La primera vez que abres la versión 0.2.0 con datos de la versión anterior (0.1.0), la aplicación **hace sola una copia de seguridad antes de actualizar la base de datos**:

- Se guarda en la misma carpeta de copias: `C:\Users\<tu usuario de Windows>\AppData\Roaming\inventario-consultorio\backups\`.
- Su nombre empieza por `premigracion_v2_` y sigue con la fecha y la hora, por ejemplo `premigracion_v2_2026-12-24_153000.db`.
- **No sale en la lista "Copias disponibles"** y la aplicación no la borra al rotar las copias. Sigue en la carpeta hasta que tú la borres.
- Si la necesitas, restáurala con **"Restaurar desde archivo…"** (ver arriba).
- Solo se crea si la base de datos es de una versión anterior. Si la actualización terminó bien, no se crea otra copia previa al volver a abrir la aplicación. Tampoco se crea si empiezas con una instalación nueva.
- Si la actualización no terminó bien, se crea otra copia previa cada vez que abres la aplicación. **Si hay varias, elige la más reciente**: es la que tiene la fecha y la hora más nuevas en el nombre.

**Si la aplicación no pudo crear esa copia**, no actualiza los datos: se cierra y muestra este aviso (debajo aparecen la ruta del archivo y el detalle del error):

> **No se pudo preparar la actualización**
>
> No se pudo crear la copia de seguridad previa a la actualización, así que la aplicación se cerrará. Tus datos no se modificaron.
>
> Revisa que haya espacio libre en el disco y vuelve a abrir la aplicación. Si el problema continúa, pide ayuda técnica.

En ese caso, revisa que haya espacio libre en el disco y vuelve a abrir la aplicación. Si el problema continúa, pide ayuda técnica. No borres ni muevas la carpeta de datos.

**Si el archivo de datos está dañado**, el aviso es distinto:

> **No se pudo abrir la base de datos**
>
> El archivo de datos está dañado, así que la aplicación se cerrará. No se modificó nada.
>
> Pide ayuda técnica para recuperar una copia de seguridad.

En ese caso, no borres ni reemplaces nada: pide ayuda técnica para recuperar una copia de seguridad. La aplicación también muestra el título **"No se pudo abrir la base de datos"** con el texto **"La aplicacion se cerrara sin modificar el archivo."** cuando no logra abrir la base de datos al iniciar; si lo ves, la aplicación se cierra sin tocar el archivo y conviene pedir ayuda técnica.

---

## 9. ¿Dónde están mis datos?

Toda la información (productos, movimientos, procedimientos, ventas y copias de seguridad) se guarda **en este mismo computador**, no en internet ni en la nube.

En la aplicación instalada, la carpeta es:

```
C:\Users\<tu usuario de Windows>\AppData\Roaming\inventario-consultorio\
```

Dentro de esa carpeta:

- `database\consultorio.db` → la base de datos con toda la información actual.
- `backups\` → las copias de seguridad guardadas por la aplicación, incluidas las copias previas a una actualización (`premigracion_v2_…`).

**No es necesario que entres a esa carpeta para el uso diario** — es solo para que sepas dónde está la información en caso de que necesites copiarla a un USB o enviarla a soporte técnico.

> Si en algún momento desinstalas o actualizas la aplicación, esta carpeta **no se borra**: tu información sigue intacta. Si vas a volver a una versión anterior, pide ayuda técnica antes de borrar o mover archivos.

> **Recuerda:** no escribas datos de pacientes en nombres de productos, procedimientos o frecuentes. La aplicación no pide datos de pacientes y no debe guardarlos.

---

## 10. Qué hacer si algo sale mal

- Si ves un mensaje de error, léelo — está escrito para explicar qué pasó (por ejemplo, **"No hay stock suficiente"**, **"El precio es obligatorio. Escribe 0 si fue una cortesía."** o **"No se puede eliminar: el producto tiene movimientos registrados en su historial."**). No es un error técnico, es la aplicación cuidando que los datos queden correctos.
- Si la aplicación no abre o se ve rara, ciérrala por completo y vuelve a abrirla.
- Si aparece **"No se pudo preparar la actualización"**, la aplicación no tocó tus datos. Revisa que haya espacio libre en el disco y vuelve a abrirla. Si sigue igual, pide ayuda técnica.
- Si aparece **"No se pudo abrir la base de datos"**, no borres ni muevas la carpeta de datos: pide ayuda técnica para recuperar una copia de seguridad.
- Si necesitas volver a un estado anterior, usa una copia de la sección **"Copias de seguridad"** (o el botón **"Restaurar desde archivo…"** si la copia está en otro disco o es la copia previa a la actualización). Recuerda que al restaurar la aplicación crea una copia de seguridad previa y se reinicia.
- No escribas datos de pacientes en ningún campo de nombre. Si necesitas una nota para ti, usa el nombre del producto o del procedimiento sin datos personales.
