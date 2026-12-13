function NavBar({ routes, activeKey, onSelect }) {
  return (
    <nav className="flex gap-1 border-b border-slate-200 bg-white px-6 pt-3">
      {routes.map((route) => (
        <button
          key={route.key}
          onClick={() => onSelect(route.key)}
          className={`rounded-t px-4 py-2 text-sm font-medium ${
            activeKey === route.key
              ? 'border border-b-0 border-slate-200 bg-slate-100 text-slate-900'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {route.label}
        </button>
      ))}
    </nav>
  )
}

export default NavBar
