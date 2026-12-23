// Una sola linea recorre la franja y dibuja en el centro la figura de C'MINE.
// Los extremos se prolongan fuera del viewBox para llegar a los bordes de la
// ventana sin cortes; el contenedor de la franja recorta lo que sobra.
const LINE =
  'M-2000 197H34C66 197 70 168 78 150C90 122 106 102 128 85C146 71 164 60 182 60C207 60 218 82 218 106C218 146 172 197 128 197C84 197 38 146 38 106C38 82 49 60 74 60C92 60 110 71 128 85C150 102 166 122 178 150C186 168 190 197 222 197H2256'

function Stroke({ className }) {
  return (
    <svg
      viewBox="0 0 256 200"
      fill="none"
      stroke="currentColor"
      strokeWidth="6"
      className={`h-[calc(100%-8px)] w-auto overflow-visible ${className}`}
    >
      <circle cx="128" cy="26" r="17" />
      <path d={LINE} />
    </svg>
  )
}

function ContinuousLine({ complete }) {
  const layer = 'absolute inset-0 flex items-end justify-center overflow-hidden'

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <div className={layer}>
        <Stroke className="text-gold-pale" />
      </div>
      {complete && (
        <div className={`${layer} animate-trace-line`}>
          <Stroke className="text-gold" />
        </div>
      )}
    </div>
  )
}

export default ContinuousLine
