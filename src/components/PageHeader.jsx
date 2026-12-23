function PageHeader({ title, description, children }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold text-ink-900 min-[1200px]:text-[28px]">{title}</h1>
        <p className="mt-1 text-[15px] text-ink-500">{description}</p>
      </div>
      {children}
    </header>
  )
}

export default PageHeader
