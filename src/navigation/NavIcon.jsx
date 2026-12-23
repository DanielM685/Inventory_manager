// Iconos de linea con extremos redondos y grosor unico, como el simbolo de C'MINE.
const PATHS = {
  dashboard: (
    <>
      <path d="M4 15a8 8 0 0 1 16 0" />
      <path d="m12 15 3.5-4.5" />
      <path d="M4 19h16" />
    </>
  ),
  products: (
    <>
      <path d="M9 3h6v4l2 3v11H7V10l2-3Z" />
      <path d="M7 14h10" />
    </>
  ),
  movements: (
    <>
      <path d="M8 19V5" />
      <path d="m4 9 4-4 4 4" />
      <path d="M16 5v14" />
      <path d="m12 15 4 4 4-4" />
    </>
  ),
  sales: (
    <>
      <path d="M6 8h12l1 13H5Z" />
      <path d="M9 11V7a3 3 0 0 1 6 0v4" />
    </>
  ),
  backup: (
    <>
      <path d="M12 3 4 6v6c0 4.5 3.5 7.5 8 9 4.5-1.5 8-4.5 8-9V6Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  )
}

function NavIcon({ name }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="hidden h-5 w-5 shrink-0 min-[1080px]:block"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}

export default NavIcon
