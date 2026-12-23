function DirectionIcon({ isEntry, className = '' }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path d={isEntry ? 'M8 14V2M3.5 6.5 8 2l4.5 4.5' : 'M8 2v12M3.5 9.5 8 14l4.5-4.5'} />
    </svg>
  )
}

export default DirectionIcon
