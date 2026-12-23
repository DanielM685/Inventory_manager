// Clases compartidas por pantallas, tablas y formularios (ver DESIGN.md).

export const PAGE =
  'mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-8 pb-14 pt-5 min-[1200px]:gap-10 min-[1200px]:px-14 min-[1200px]:pt-9'

// Zona donde se registra algo: fondo hueso, sin borde ni sombra.
export const PANEL = 'rounded-xl bg-ink-100 p-5 min-[1200px]:p-6'

export const SECTION_TITLE = 'text-xl font-semibold text-ink-900'
export const HINT = 'text-sm text-ink-500'
export const EMPTY = 'text-[15px] text-ink-500'

const BUTTON =
  'inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60'

export const BUTTON_PRIMARY = `${BUTTON} bg-brown-600 text-white hover:bg-brown-700`
export const BUTTON_ENTRY = `${BUTTON} bg-moss-600 text-white hover:bg-moss-700`
export const BUTTON_EXIT = `${BUTTON} bg-sienna-600 text-white hover:bg-sienna-700`
export const BUTTON_DANGER = `${BUTTON} bg-brick-600 text-white hover:bg-brick-700`
export const BUTTON_SECONDARY = `${BUTTON} border border-ink-400 bg-white text-ink-800 hover:border-ink-700 hover:bg-ink-50`

const ROW_ACTION =
  'rounded-md px-2 py-1 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50'

export const ROW_ACTION_DEFAULT = `${ROW_ACTION} text-brown-600 hover:bg-brown-100`
export const ROW_ACTION_DANGER = `${ROW_ACTION} text-brick-600 hover:bg-brick-100`

export const LABEL = 'flex min-w-0 flex-col gap-1.5 text-sm font-medium text-ink-700'
export const FIELD =
  'h-[42px] w-full min-w-0 rounded-lg border border-ink-400 bg-white px-3 text-[15px] font-normal text-ink-900 transition-colors placeholder:text-ink-400 hover:border-ink-700 focus-visible:border-brown-600 disabled:cursor-not-allowed disabled:border-ink-300 disabled:bg-ink-50 disabled:text-ink-500'
export const SELECT = `${FIELD} select-field pr-9`

// El margen negativo deja que la ultima accion de cada fila quede alineada al borde
// sin provocar desplazamiento horizontal.
export const TABLE_SCROLL = 'relative -mr-2 overflow-x-auto pr-2'
export const TABLE = 'w-full border-collapse text-[15px]'
export const TH = 'pb-2.5 pr-4 text-left text-[13px] font-medium text-ink-500 last:pr-0'
export const TH_NUMBER = 'pb-2.5 pr-4 text-right text-[13px] font-medium text-ink-500 last:pr-0'
export const TR = 'border-t border-ink-200 align-baseline transition-colors hover:bg-ink-50'
export const TD = 'py-2.5 pr-4 text-ink-700 last:pr-0'
export const TD_NUMBER = 'py-2.5 pr-4 text-right tabular-nums text-ink-700 last:pr-0'
