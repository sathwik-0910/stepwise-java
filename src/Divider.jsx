import { useLayoutEffect, useRef, useState } from 'react'

// Sizes are relative to the containing panel. Stacked phone panels use the viewport.
export default function Divider({ id, label, vertical = false, initial, min = 20, max = 80 }) {
  const bar = useRef()
  const drag = useRef()
  const key = 'sw1.split.' + id
  const [value, setValue] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(key))
      if (saved >= min && saved <= max) return saved
    } catch {
      /* Local storage is optional. */
    }
    return initial
  })
  useLayoutEffect(() => {
    bar.current.parentElement.style.setProperty('--' + id, value + '%')
    bar.current.parentElement.style.setProperty('--' + id + 'Mobile', value + 'dvh')
    try {
      localStorage.setItem(key, String(value))
    } catch {
      /* Private browsing. */
    }
  }, [value, key, id])
  const resize = (n) => setValue(Math.max(min, Math.min(max, Math.round(n * 10) / 10)))
  const position = (e) => (vertical ? e.clientX : e.clientY)
  function start(e) {
    if (e.button !== 0) return
    const el = bar.current
    el.setPointerCapture(e.pointerId)
    const parent = el.parentElement
    const rect = el.getBoundingClientRect()
    const bounds = parent.getBoundingClientRect()
    const length = vertical ? bounds.width : bounds.height
    // On phones the panel uses display: contents. Its preceding section
    // occupies a fraction of the viewport, so scale the drag to match.
    const mobileScale = id === 'editor' ? 0.5 : id === 'visual' && !el.closest('.onlyVisual') ? 0.65 : 1
    const span = length || window.innerHeight * mobileScale
    const offset = length
      ? vertical
        ? rect.left - bounds.left
        : rect.top - bounds.top
      : el.previousElementSibling.getBoundingClientRect().height
    drag.current = { start: position(e), length: span, base: (100 * offset) / span }
  }
  function move(e) {
    const d = drag.current
    if (!d || !bar.current.hasPointerCapture(e.pointerId)) return
    resize(d.base + (100 * (position(e) - d.start)) / d.length)
  }
  function keydown(e) {
    const keys = vertical ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
    if (keys.includes(e.key)) resize(value + (e.key === keys[0] ? -3 : 3))
    else if (e.key === 'Enter') resize(initial)
    else return
    e.preventDefault()
  }
  return (
    <div
      ref={bar}
      className={'divider ' + id + (vertical ? ' vertical' : '')}
      role="separator"
      aria-label={label}
      tabIndex={0}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      title={label + ' · Drag or use arrow keys · Double-click to reset'}
      onPointerDown={start}
      onPointerMove={move}
      onLostPointerCapture={() => {
        drag.current = null
      }}
      onKeyDown={keydown}
      onDoubleClick={() => resize(initial)}
    />
  )
}
