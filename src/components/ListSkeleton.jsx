function ListSkeleton({ rows = 5, label }) {
  return (
    <div>
      {label && (
        <p role="status" className="sr-only">
          {label}
        </p>
      )}
      <div className="flex flex-col gap-4" aria-hidden="true">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="h-7 rounded bg-ink-100" />
        ))}
      </div>
    </div>
  )
}

export default ListSkeleton
