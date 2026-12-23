import { useState } from 'react'
import { routes } from './routes'
import NavBar from './NavBar'
import symbol from '../assets/cmine-symbol.png'

// Responsable de decidir que pagina se muestra. Sin React Router: navegacion
// por estado local, suficiente mientras las paginas sean pocas y no haya
// necesidad de URLs/deep-linking.
function AppNavigator() {
  const [activeKey, setActiveKey] = useState(routes[0].key)
  const activeRoute = routes.find((route) => route.key === activeKey) ?? routes[0]
  const ActivePage = activeRoute.Component

  return (
    <div className="min-h-screen bg-white text-ink-900">
      <header className="sticky top-0 z-20 bg-ink-100">
        <div className="mx-auto flex h-[72px] w-full max-w-[1440px] items-stretch justify-between gap-6 px-8 min-[1200px]:h-20 min-[1200px]:px-14">
          <div className="flex shrink-0 items-center gap-3">
            <img src={symbol} alt="" width="48" height="48" className="h-12 w-12" />
            <span className="sr-only text-[22px] min-[760px]:not-sr-only tracking-[0.05em] text-brown-600">
              C&apos;MINE
            </span>
          </div>
          <NavBar routes={routes} activeKey={activeKey} onSelect={setActiveKey} />
        </div>
      </header>
      <main key={activeKey} className="animate-fade-in">
        <ActivePage />
      </main>
    </div>
  )
}

export default AppNavigator
