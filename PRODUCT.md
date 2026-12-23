# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

La única usuaria es la doctora de C'MINE, un consultorio médico pequeño. No tiene perfil técnico. Usa la app en su computador para saber qué hay en stock, qué debe reponer y cuánto ha vendido y ganado.

No hay otros roles: ni asistente, ni cuentas, ni permisos.

## Product Purpose

Aplicación de escritorio para controlar el inventario y las ventas de productos del consultorio sin procesos complejos. Permite crear y editar productos, registrar entradas, salidas y ventas, consultar el estado del inventario y los reportes, y respaldar o restaurar los datos.

Funciona bien si la doctora puede hacer estas tareas sin ayuda técnica y confiar en que las cantidades y los montos son correctos.

## Positioning

Un programa local hecho para un solo consultorio: funciona sin internet, servidores ni cuentas, y los datos se quedan en el computador de la doctora. Inventario y ventas están unidos: guardar una venta descuenta el stock y anularla lo devuelve.

## Operating Context

- App de Electron para Windows. Se percibe como un programa instalado y puede quedar abierta todo el día. La ventana se abre a 1000×700.
- Cinco secciones: Dashboard (pantalla inicial), Productos, Movimientos, Ventas y Copias de seguridad.
- Tareas habituales: registrar mercadería que llega, registrar lo que se usa o entrega, registrar ventas (también de días anteriores), revisar el stock bajo y consultar reportes por fechas.
- La app crea una copia de seguridad automática al abrirse, como máximo una cada 24 horas.
- `MANUAL_USUARIO.md` describe la interfaz con los nombres exactos de botones y pantallas. Si cambian, hay que actualizarlo.

## Capabilities and Constraints

**Reglas que la interfaz debe respetar**

- La cantidad de un producto no se edita directamente: solo cambia con entradas, salidas y ventas.
- El stock nunca queda en negativo.
- Un producto con movimientos no se puede eliminar.
- Hay stock bajo cuando la cantidad es igual o menor que la mínima.
- Cada venta conserva el precio y el costo de ese momento. El precio de cada línea se puede ajustar al vender.
- Los montos son pesos colombianos enteros, sin decimales, con formato `es-CO`.
- Anular una venta y restaurar una copia requieren confirmación. Restaurar guarda antes los datos actuales y reinicia la app.

**Límites técnicos**

- La app funciona sin conexión y su CSP solo admite recursos propios. Fuentes, iconos e imágenes deben ir incluidos en ella.
- El renderer accede a los datos solo mediante `src/services/`, que envuelve `window.api`.
- El stack existente es Electron, React 19 y Tailwind CSS 3.

**Terminología:** producto, entrada, salida, movimiento, venta, anular, stock bajo, cantidad mínima, costo de compra, precio de venta, ingresos, ganancia, margen, copia de seguridad.

**Fuera del alcance actual:** pacientes o clientes en las ventas, medios de pago, descuentos, folios, servicios médicos, exportación de reportes, usuarios y sincronización en la nube. Historia clínica, agenda y facturación figuran en la especificación solo como posibilidades futuras.

## Brand Commitments

- La marca del consultorio es **C'MINE**, con el lema «Medicina que transforma». Su logo e identidad deben estar presentes en la interfaz.
- La aplicación instalada conserva el nombre **Inventario Consultorio**.
- El logo es una figura de trazo continuo con un círculo encima, en dorado. La doctora también lo usa sobre un círculo negro, con el nombre y el lema debajo.
- La marca ya usa iconos de línea y silueta, en tonos marrones y dorados sobre fondo claro, para sus temas de medicina estética y «Suero's Stand».
- La interfaz está en español y tutea a la usuaria, con palabras sencillas y sin tecnicismos.

## Evidence on Hand

- Símbolo del logo, sin nombre ni lema: `build/icon.png` y `resources/icon.png` (PNG de 1024×1024 con transparencia).
- Datos de prueba: `npm run seed:dev` crea 15 productos, 160 movimientos y 60 ventas. Son ficticios.
- Documentación: `PROYECT_SPEC.md`, `VENTAS_SPEC.md` y `MANUAL_USUARIO.md`.
- **No está en el repositorio:** el logo completo con nombre y lema, una versión vectorial, los iconos de la marca ni un manual de identidad. Solo se han visto en capturas de baja resolución. No se deben inventar valores oficiales de color o tipografía.
- **No hay** datos reales del consultorio, testimonios ni métricas de uso.

## Product Principles

1. **Entenderse sin ayuda.** Cada pantalla debe poder usarse sin conocimientos técnicos.
2. **Proteger la confianza en los números.** Stock y dinero se muestran con claridad, y cada cambio deja ver su resultado.
3. **Lo urgente primero.** Lo que hay que reponer y lo ocurrido hoy se encuentran sin buscar.
4. **Prevenir antes que corregir.** Las acciones delicadas explican sus consecuencias antes de confirmarse.
5. **La marca acompaña a la tarea.** C'MINE se reconoce en la app sin estorbar el registro ni la lectura de datos.

## Accessibility & Inclusion

No se conocen necesidades particulares de la usuaria ni se ha fijado un estándar formal. La interfaz actual ya respeta `prefers-reduced-motion`, usa foco visible en la navegación y marca la sección activa con `aria-current`.
