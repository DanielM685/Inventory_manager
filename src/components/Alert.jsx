const STYLES = {
  error: 'border-red-200 bg-red-50 text-red-700',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700'
}

function Alert({ type = 'error', children }) {
  return <div className={`rounded border px-3 py-2 text-sm ${STYLES[type]}`}>{children}</div>
}

export default Alert
