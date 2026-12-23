import NavIcon from './NavIcon'

function NavBar({ routes, activeKey, onSelect }) {
  return (
    <nav
      aria-label="Secciones de la aplicación"
      className="flex min-w-0 items-stretch gap-3 overflow-x-auto min-[860px]:gap-5 min-[1080px]:gap-8"
    >
      {routes.map((route) => {
        const isActive = activeKey === route.key

        return (
          <button
            key={route.key}
            type="button"
            onClick={() => onSelect(route.key)}
            aria-current={isActive ? 'page' : undefined}
            className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap border-b-4 border-t-4 border-t-transparent px-1 text-[15px] font-medium transition-colors focus-visible:-outline-offset-4 ${
              isActive
                ? 'border-b-gold text-ink-900'
                : 'border-b-transparent text-ink-500 hover:border-b-ink-300 hover:text-ink-900 active:text-brown-600'
            }`}
          >
            <NavIcon name={route.key} />
            {route.label}
          </button>
        )
      })}
    </nav>
  )
}

export default NavBar
