function SectionTabs({ label, tabs, activeKey, onSelect }) {
  return (
    <nav
      aria-label={label}
      className="flex min-w-0 items-stretch gap-6 overflow-x-auto border-b border-ink-200"
    >
      {tabs.map((tab) => {
        const isActive = activeKey === tab.key

        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onSelect(tab.key)}
            aria-current={isActive ? 'page' : undefined}
            className={`shrink-0 whitespace-nowrap border-b-2 px-1 pb-3 pt-1 text-[15px] font-medium transition-colors focus-visible:-outline-offset-2 ${
              isActive
                ? 'border-b-brown-600 text-ink-900'
                : 'border-b-transparent text-ink-500 hover:border-b-ink-300 hover:text-ink-900 active:text-brown-600'
            }`}
          >
            {tab.label}
          </button>
        )
      })}
    </nav>
  )
}

export default SectionTabs
