import { useState } from 'react'
import { routes } from './routes'
import NavBar from './NavBar'

// Responsable de decidir que pagina se muestra. Sin React Router: navegacion
// por estado local, suficiente mientras las paginas sean pocas y no haya
// necesidad de URLs/deep-linking.
function AppNavigator() {
  const [activeKey, setActiveKey] = useState(routes[0].key)
  const activeRoute = routes.find((route) => route.key === activeKey) ?? routes[0]
  const ActivePage = activeRoute.Component

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto w-full max-w-7xl px-4 pt-3 sm:px-6">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              Inventario
            </span>
            <span className="text-xs text-slate-500">
              Consultorio &middot; stock, movimientos y ventas
            </span>
          </div>
          <NavBar routes={routes} activeKey={activeKey} onSelect={setActiveKey} />
        </div>
      </header>
      <main
        key={activeKey}
        className="mx-auto w-full max-w-7xl animate-fade-in px-4 py-6 sm:px-6"
      >
        <ActivePage />
      </main>
    </div>
  )
}

export default AppNavigator
