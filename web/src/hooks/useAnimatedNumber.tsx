import { useEffect, useRef, useState } from 'react'

/**
 * Interpolação suave de números (inspirada em franciscop/ola),
 * respeitando `prefers-reduced-motion: reduce`.
 */
export function useAnimatedNumber(target: number, duration = 260): number {
  const [display, setDisplay] = useState(target)
  const fromRef = useRef(target)

  useEffect(() => {
    const startValue = fromRef.current
    if (startValue === target) {
      setDisplay(target)
      return
    }
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced || duration <= 0) {
      fromRef.current = target
      setDisplay(target)
      return
    }

    let rafId = 0
    const startTime = performance.now()
    const tick = (now: number) => {
      const elapsed = now - startTime
      const t = Math.min(1, elapsed / duration)
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3)
      const current = Math.round(startValue + (target - startValue) * eased)
      setDisplay(current)
      if (t < 1) {
        rafId = requestAnimationFrame(tick)
      } else {
        fromRef.current = target
      }
    }
    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
      fromRef.current = target
    }
  }, [target, duration])

  return display
}

export function AnimatedNumber({ value, format }: { value: number; format?: (n: number) => string }) {
  const animated = useAnimatedNumber(value)
  return <>{format ? format(animated) : animated}</>
}
