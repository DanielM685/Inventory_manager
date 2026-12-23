# Manual de uso — Inventario Consultorio

Guía rápida para usar la aplicación de inventario del consultorio. No necesitas conocimientos técnicos para seguirla.

---

## 1. Instalar la aplicación

Este paso solo se hace **una vez** (la primera vez que se usa la aplicación en el computador, o cuando se instale una versión nueva).

1. Te entregarán un archivo llamado algo como **`inventario-consultorio-0.1.0-setup.exe`**. Guárdalo donde lo puedas encontrar fácil (por ejemplo, en "Descargas" o el Escritorio).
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

> **¿Vas a instalar una versión nueva más adelante?** Puedes hacerlo tranquilamente siguiendo estos mismos pasos: la información del consultorio (productos, movimientos, backups) **no se borra** al instalar una actualización.

---

## 2. Abrir la aplicación

Haz doble clic en el ícono **Inventario Consultorio** del Escritorio, o búscalo en el Menú Inicio de Windows.

La aplicación se abre en una ventana con cinco pestañas en la parte de arriba:

```
Dashboard   Productos   Movimientos   Ventas   Copias de seguridad
```

Haz clic en cualquiera de esas pestañas para cambiar de pantalla. Puedes tenerla abierta todo el día sin problema.

---

## 3. Crear un producto

1. Ve a la pestaña **Productos**.
2. Haz clic en el botón **"Nuevo producto"** (arriba a la derecha).
3. Completa:
   - **Nombre** (obligatorio, por ejemplo "Guantes de nitrilo").
   - **Categoría** (opcional, por ejemplo "Bioseguridad").
   - **Cantidad inicial**: cuántas unidades tienes ahora.
   - **Cantidad mínima**: a partir de qué cantidad quieres que la aplicación te avise que se está agotando.
   - **Costo de compra**: cuánto te cuesta cada unidad (en pesos, sin decimales).
   - **Precio de venta**: a cuánto vendes cada unidad (en pesos, sin decimales).
4. Haz clic en **"Crear producto"**.

El producto aparece de inmediato en la lista. Verás un mensaje verde confirmando que se creó correctamente.

### Precios y costos

- Los montos se manejan en **pesos, sin decimales**.
- Puedes cambiar el **Costo de compra** y el **Precio de venta** cuando quieras al editar el producto.
- Cuando registras una venta, la aplicación guarda el precio y el costo de ese momento. Por eso, cambiar un precio después **no modifica** las ventas que ya se hicieron.

### Editar un producto

Haz clic en **"Editar"** junto al producto. Puedes cambiar el nombre, la categoría, la cantidad mínima, el costo de compra y el precio de venta.

> **Importante:** desde aquí **no se puede cambiar la cantidad actual** de un producto. Eso se hace únicamente registrando una entrada o una salida (ver más abajo) — así el historial de movimientos siempre coincide con el stock real.

### Eliminar un producto

Haz clic en **"Eliminar"** y confirma. Si el producto **ya tiene movimientos registrados** (entradas o salidas), la aplicación no lo dejará eliminar y te lo explicará con un mensaje — esto es intencional, para no perder el historial.

### Buscar un producto

Escribe en el cuadro "Buscar por nombre..." de la pestaña Productos; la lista se filtra mientras escribes.

---

## 4. Registrar una entrada de stock

Usa esto cuando **llega mercadería nueva** (compraste más guantes, gasas, etc.).

1. Ve a la pestaña **Movimientos**.
2. En el recuadro **"Registrar entrada"**:
   - Selecciona el **Producto**.
   - Escribe la **Cantidad** que ingresó.
   - Haz clic en **"Guardar entrada"**.
3. Verás un mensaje confirmando el producto, la cantidad y el stock resultante.

La cantidad del producto se actualiza automáticamente — no necesitas ir a editarlo.

---

## 5. Registrar una salida de stock

Usa esto cuando **se usa o se entrega** un producto (se gastó, se le dio a un paciente, etc.).

1. Ve a la pestaña **Movimientos**.
2. En el recuadro **"Registrar salida"**:
   - Selecciona el **Producto**.
   - Escribe la **Cantidad** que salió.
   - Haz clic en **"Guardar salida"**.

Si intentas sacar más cantidad de la que hay disponible, la aplicación te avisará y no dejará registrar la salida — así el inventario nunca queda en números negativos.

Más abajo, en la misma pantalla, puedes ver el **Historial de movimientos**: qué producto, si fue entrada o salida, cuánto y cuándo. El historial se muestra por páginas.

---

## 6. Registrar una venta

Usa la pestaña **Ventas** para registrar cuando vendes uno o varios productos.

1. Ve a la pestaña **Ventas**.
2. En el recuadro **"Registrar venta"**:
   - Revisa la **Fecha de la venta** (por defecto aparece el día actual).
   - Selecciona el **Producto**. Al seleccionarlo, se llena el **Precio de venta** con el precio actual del producto; puedes ajustarlo si hace falta.
   - Escribe la **Cantidad**.
   - Si la venta incluye más productos, haz clic en **"+ Agregar producto"**.
   - Revisa el **Total** y haz clic en **"Guardar venta"**.
3. Verás un mensaje confirmando que la venta quedó registrada.

Al guardar la venta, la aplicación descuenta automáticamente del inventario las cantidades vendidas.

### Historial de ventas y anulación

Debajo del formulario aparece el **Historial de ventas**, con la fecha, la cantidad de productos y el total. El historial se muestra por páginas.

- Para ver las líneas de una venta, haz clic en **"Ver detalle"** (y en **"Ocultar detalle"** para cerrarlo).
- Para anular una venta, haz clic en **"Anular"** y confirma el mensaje. La aplicación restaura el stock de los productos de esa venta.

### Reportes de ventas

En la misma pestaña **Ventas**, más abajo, está la sección **Reportes**:

- **Desde** y **Hasta**: filtran el reporte por fechas. Si dejas los campos vacíos, se muestra todo el historial.
- **Resumen del periodo**: muestra Ventas, Ingresos, Costo total y Ganancia.
- **Productos**: lista los productos vendidos en el periodo. Puedes cambiar el orden con "Ordenar por cantidad vendida", "ingresos", "ganancia" o "margen".

Si eliges una fecha inicial posterior a la fecha final, la aplicación mostrará un mensaje de error.

---

## 7. Revisar el Dashboard

La pestaña **Dashboard** es la pantalla principal — te da un vistazo rápido del estado del inventario y del día sin tener que buscar nada:

- **Productos registrados**: cuántos productos distintos tienes cargados.
- **Productos con stock bajo**: cuántos productos están en su cantidad mínima o por debajo.
- **Ingreso de hoy** y **Ganancia total**: resumen calculado a partir de las ventas registradas.
- **Productos con stock bajo** (lista): cada producto con su cantidad actual y su mínima (por ejemplo, "1 de 3") y una barra dorada que muestra cuánto queda. Los más urgentes aparecen primero.
- **Últimos movimientos**: las últimas entradas y salidas registradas. Al lado del título verás cuántos hubo en los últimos 7 días.

Si todo está en orden, el Dashboard te lo indica con mensajes claros.

---

## 8. Copias de seguridad (backup)

La información del consultorio es importante — por eso conviene respaldarla.

**La aplicación ya crea una copia automática una vez al día**, cada vez que la abres (no tienes que hacer nada para eso).

### Crear una copia manual

1. Ve a la pestaña **"Copias de seguridad"**.
2. Haz clic en **"Crear copia de seguridad ahora"**.
3. Espera el mensaje de confirmación con el nombre del archivo creado (algo como `backup_2026-09-16_2200.db`).

### Ver las copias disponibles

En la sección **"Copias disponibles"** verás la lista de copias guardadas por la aplicación, con su fecha y tamaño.

### Restaurar una copia desde la lista

1. En la lista de **"Copias disponibles"**, haz clic en **"Restaurar"** en la copia que quieras recuperar.
2. La aplicación te pedirá confirmación. El mensaje avisa que se creará una copia de seguridad de los datos actuales y que la aplicación se reiniciará automáticamente.
3. Si confirmas, la copia se restaura y la aplicación se reinicia para abrir los datos restaurados.

### Restaurar desde un archivo externo

Si tienes una copia guardada en otro lugar (por ejemplo, un USB):

1. Haz clic en **"Restaurar desde archivo…"**.
2. Confirma el mensaje (también avisa que se creará una copia de seguridad de los datos actuales y que la aplicación se reiniciará automáticamente).
3. Elige el archivo de copia (`.db`) que quieras restaurar.
4. Si el archivo es válido, la aplicación lo restaura y se reinicia.

Si el archivo no es una copia válida de esta aplicación, verás un mensaje de error y tus datos actuales no cambiarán.

### Guardar una copia en otro disco

Para guardar una copia en otra ubicación (por ejemplo, un USB o una carpeta de respaldo):

1. Haz clic en **"Guardar copia en otro disco…"**.
2. Elige la carpeta y el nombre del archivo.
3. La aplicación guardará una copia de la base de datos en esa ubicación y te mostrará la ruta donde quedó guardada.

---

## 9. ¿Dónde están mis datos?

Toda la información (productos, movimientos, ventas y copias de seguridad) se guarda **en este mismo computador**, no en internet ni en la nube.

En la aplicación instalada, la carpeta es:

```
C:\Users\<tu usuario de Windows>\AppData\Roaming\inventario-consultorio\
```

Dentro de esa carpeta:

- `database\consultorio.db` → la base de datos con toda la información actual.
- `backups\` → las copias de seguridad guardadas por la aplicación.

**No es necesario que entres a esa carpeta para el uso diario** — es solo para que sepas dónde está la información en caso de que necesites copiarla a un USB o enviarla a soporte técnico.

> Si en algún momento desinstalas o actualizas la aplicación, esta carpeta **no se borra**: tu información sigue intacta.

---

## 10. Qué hacer si algo sale mal

- Si ves un mensaje de error, léelo — está escrito para explicar qué pasó (por ejemplo, "no hay stock suficiente" o "el producto tiene movimientos registrados"). No es un error técnico, es la aplicación cuidando que los datos queden correctos.
- Si la aplicación no abre o se ve rara, ciérrala por completo y vuelve a abrirla.
- Si necesitas volver a un estado anterior, usa una copia de la sección **"Copias de seguridad"** (o el botón **"Restaurar desde archivo…"** si la copia está en otro disco). Recuerda que al restaurar la aplicación crea una copia de seguridad previa y se reinicia.
