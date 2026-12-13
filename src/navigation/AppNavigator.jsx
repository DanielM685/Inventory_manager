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
    <div className="min-h-screen bg-slate-100">
      <NavBar routes={routes} activeKey={activeKey} onSelect={setActiveKey} />
      <ActivePage />
    </div>
  )
}

export default AppNavigator
