import { useLayoutEffect, useRef, type RefObject } from 'react'

/** Anima a troca de posições de uma lista quando a ordem muda (ultrapassagens no ranking). */
export function useFlip<T extends HTMLElement>(order: string): RefObject<T> {
  const ref = useRef<T>(null)
  const tops = useRef(new Map<string, number>())

  useLayoutEffect(() => {
    const list = ref.current
    if (!list) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const next = new Map<string, number>()
    for (const el of list.querySelectorAll<HTMLElement>('[data-flip]')) {
      const id = el.dataset.flip ?? ''
      const before = tops.current.get(id)
      next.set(id, el.offsetTop)
      if (!calm && before !== undefined && before !== el.offsetTop) {
        el.animate(
          [{ transform: `translateY(${before - el.offsetTop}px)` }, { transform: 'none' }],
          { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' }
        )
        // Quem subiu acende por um instante.
        if (before > el.offsetTop) {
          const accent = getComputedStyle(el).getPropertyValue('--queijo')
          el.animate([{ backgroundColor: accent }, { backgroundColor: accent, offset: 0.4 }, {}], 1600)
        }
      }
    }
    tops.current = next
  }, [order])

  return ref
}
