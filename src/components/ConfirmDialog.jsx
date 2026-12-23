import { useId, useLayoutEffect, useRef } from 'react'
import { BUTTON_DANGER, BUTTON_PRIMARY, BUTTON_SECONDARY } from './styles'

// Confirmacion previa a una accion delicada. Se monta solo mientras hace falta.
// Escape equivale a cancelar y el foco inicial queda en el boton que no hace nada.
function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancelar',
  danger = false,
  onConfirm,
  onCancel
}) {
  const ref = useRef(null)
  const titleId = useId()
  const bodyId = useId()

  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    // Cerrar antes de desmontar devuelve el foco al boton que abrio el dialogo.
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      className="w-[min(480px,calc(100vw-48px))] rounded-xl bg-white p-6 text-ink-900 shadow-[0_16px_40px_rgb(33_26_19/0.24)] backdrop:bg-ink-900/50"
    >
      <h2 id={titleId} className="break-words text-xl font-semibold">
        {title}
      </h2>
      <p id={bodyId} className="mt-2 text-[15px] leading-relaxed text-ink-600">
        {children}
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onCancel} className={BUTTON_SECONDARY}>
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={danger ? BUTTON_DANGER : BUTTON_PRIMARY}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}

export default ConfirmDialog
