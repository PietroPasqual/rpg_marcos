import { useSyncExternalStore } from 'react'

export interface Toast {
  id: number
  text: string
  tone: 'ok' | 'error'
}

const MAX = 3
const LIFETIME_MS = 4500
const listeners = new Set<() => void>()
let toasts: Toast[] = []
let nextId = 1

function set(next: Toast[]) {
  toasts = next
  listeners.forEach((l) => l())
}

export const dismissToast = (id: number): void => set(toasts.filter((t) => t.id !== id))

export function toast(text: string, tone: Toast['tone'] = 'ok'): void {
  const id = nextId++
  set([{ id, text, tone }, ...toasts].slice(0, MAX))
  setTimeout(() => dismissToast(id), LIFETIME_MS)
}

export const useToasts = (): Toast[] =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => toasts,
  )
