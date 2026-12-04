import { useSyncExternalStore, type PointerEvent } from 'react'

/** Width of the left column on large screens, remembered between visits and tools. */
const KEY = 'statistics-toolbox.sidebar-width'
const DEFAULT = 320
const MIN = 240
const MAX = 720

let width: number | undefined
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const read = () => (width ??= Number(localStorage.getItem(KEY)) || DEFAULT)

function setWidth(w: number) {
  width = Math.round(Math.min(MAX, Math.max(MIN, w)))
  localStorage.setItem(KEY, String(width))
  listeners.forEach((l) => l())
}

export const useSidebarWidth = () => useSyncExternalStore(subscribe, read, () => DEFAULT)

/** Draggable divider; arrow keys also resize, double click restores the default. */
export function SidebarResizer({ width }: { width: number }) {
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    // the sidebar starts at the previous sibling's left edge
    if (e.currentTarget.hasPointerCapture(e.pointerId)) setWidth(e.clientX - e.currentTarget.previousElementSibling!.getBoundingClientRect().left)
  }
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Redimensionar coluna lateral"
      aria-valuenow={width}
      aria-valuemin={MIN}
      aria-valuemax={MAX}
      tabIndex={0}
      title="Arraste para redimensionar (duplo clique restaura)"
      className="group hidden w-3 shrink-0 cursor-col-resize touch-none select-none justify-center self-stretch outline-none lg:flex"
      onPointerDown={(e) => {
        e.preventDefault() // no text selection while dragging
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={drag}
      onDoubleClick={() => setWidth(DEFAULT)}
      onKeyDown={(e) => {
        const step = e.key === 'ArrowLeft' ? -16 : e.key === 'ArrowRight' ? 16 : 0
        if (!step) return
        e.preventDefault()
        setWidth(width + step)
      }}
    >
      <div className="w-0.5 rounded bg-slate-200 transition-colors group-hover:bg-indigo-400 group-focus-visible:bg-indigo-500 group-active:bg-indigo-500" />
    </div>
  )
}
