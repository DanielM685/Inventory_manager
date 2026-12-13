function NavBar({ routes, activeKey, onSelect }) {
  return (
    <nav
      aria-label="Secciones de la aplicación"
      className="-mx-1 flex items-center gap-1 overflow-x-auto px-1 pb-2"
    >
      {routes.map((route) => {
        const isActive = activeKey === route.key

        return (
          <button
            key={route.key}
            type="button"
            onClick={() => onSelect(route.key)}
            aria-current={isActive ? 'page' : undefined}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 focus-visible:ring-offset-2 focus-visible:ring-offset-white ${
              isActive
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {route.label}
          </button>
        )
      })}
    </nav>
  )
}

export default NavBar
