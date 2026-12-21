import { useSyncExternalStore } from 'react'

export interface Toast {
  id: number
  text: string
  tone: 'ok' | 'error'
  undo?: () => void
}

const MAX = 3
const LIFETIME_MS = 4500
const UNDO_LIFETIME_MS = 8000
const listeners = new Set<() => void>()
let toasts: Toast[] = []
let nextId = 1

function set(next: Toast[]) {
  toasts = next
  listeners.forEach((l) => l())
}

export const dismissToast = (id: number): void => set(toasts.filter((t) => t.id !== id))

export function toast(text: string, { tone = 'ok', undo }: { tone?: Toast['tone']; undo?: () => void } = {}): number {
  const id = nextId++
  set([{ id, text, tone, undo }, ...toasts].slice(0, MAX))
  setTimeout(() => dismissToast(id), undo ? UNDO_LIFETIME_MS : LIFETIME_MS)
  return id
}

export const useToasts = (): Toast[] =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => toasts,
  )
