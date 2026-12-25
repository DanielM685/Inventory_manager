import { useLayoutEffect, useRef } from 'react'

const VARIANTS = {
  success: {
    container: 'border-moss-200 bg-moss-50 text-moss-800',
    icon: 'text-moss-500',
    role: 'status',
    path: (
      <>
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <path d="m22 4-10 10.01-3-3" />
      </>
    )
  },
  error: {
    container: 'border-brick-200 bg-brick-50 text-brick-800',
    icon: 'text-brick-500',
    role: 'alert',
    path: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v4" />
        <path d="M12 16h.01" />
      </>
    )
  },
  warning: {
    container: 'border-ochre-200 bg-ochre-50 text-ochre-800',
    icon: 'text-ochre-500',
    role: 'alert',
    path: (
      <>
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </>
    )
  },
  info: {
    container: 'border-ink-200 bg-ink-50 text-ink-800',
    icon: 'text-ink-500',
    role: 'status',
    path: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 16v-4" />
        <path d="M12 8h.01" />
      </>
    )
  }
}

const HEADER_GAP = 16

function stickyHeaderBottom() {
  let bottom = 0
  for (const header of document.querySelectorAll('header')) {
    const position = window.getComputedStyle(header).position
    if (position !== 'sticky' && position !== 'fixed') continue
    const rect = header.getBoundingClientRect()
    if (rect.top <= 0 && rect.bottom > bottom) bottom = rect.bottom
  }
  return bottom
}

function Alert({ type = 'error', scrollOnShow = false, children }) {
  const variant = VARIANTS[type] ?? VARIANTS.error
  const alertRef = useRef(null)

  useLayoutEffect(() => {
    if (!scrollOnShow) return
    const node = alertRef.current
    if (!node) return

    const headerBottom = stickyHeaderBottom()
    const rect = node.getBoundingClientRect()
    if (rect.top >= headerBottom && rect.bottom <= window.innerHeight) return

    const top = Math.max(0, window.scrollY + rect.top - headerBottom - HEADER_GAP)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' })
  }, [children, scrollOnShow])

  return (
    <div
      ref={alertRef}
      role={variant.role}
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-[15px] ${variant.container}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`mt-0.5 h-5 w-5 shrink-0 ${variant.icon}`}
        aria-hidden="true"
      >
        {variant.path}
      </svg>
      <div className="min-w-0 flex-1 break-words">{children}</div>
    </div>
  )
}

export default Alert
