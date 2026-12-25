import { useEffect, useState } from 'react'
import { todayIso } from '../utils/date'

const CHECK_INTERVAL_MS = 60_000

// Fecha local de hoy, al dia mientras la app sigue abierta. Se comprueba al volver
// a la ventana y cada minuto: un unico temporizador hasta medianoche fallaria si
// el equipo se suspende. React no vuelve a renderizar si la fecha no cambio.
export function useToday() {
  const [today, setToday] = useState(todayIso)

  useEffect(() => {
    const check = () => setToday(todayIso())
    const timer = setInterval(check, CHECK_INTERVAL_MS)
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])

  return today
}
