import Dashboard from '../pages/Dashboard'
import Products from '../pages/Products'
import Movements from '../pages/Movements'
import Sales from '../pages/Sales'
import Backup from '../pages/Backup'

// Lista de paginas disponibles. Agregar una pagina futura es agregar una
// entrada aqui, no tocar App.jsx ni el resto de la navegacion.
// Dashboard va primero: es la pantalla principal (ver seccion 10 de PROYECT_SPEC.md)
// y AppNavigator usa routes[0] como pestaña activa por defecto.
// Ventas queda como pestaña separada de Movimientos (ver VENTAS_SPEC.md seccion 6).
export const routes = [
  { key: 'dashboard', label: 'Dashboard', Component: Dashboard },
  { key: 'products', label: 'Productos', Component: Products },
  { key: 'movements', label: 'Movimientos', Component: Movements },
  { key: 'sales', label: 'Procedimientos y ventas', Component: Sales },
  { key: 'backup', label: 'Copias de seguridad', Component: Backup }
]
