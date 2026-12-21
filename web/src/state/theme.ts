import { useCallback, useEffect, useState } from 'react'

export type ThemeMode = 'auto' | 'light' | 'dark'
// A mesma chave é lida pelo script do index.html, que aplica o tema antes da primeira pintura.
const THEME_KEY = 'grimorio-theme'
const NEXT: Record<ThemeMode, ThemeMode> = { auto: 'dark', dark: 'light', light: 'auto' }
const BAR_COLOR = { light: '#fffdf8', dark: '#211b15' }

function savedMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'auto'
  } catch {
    return 'auto'
  }
}

export function useTheme(): [ThemeMode, () => void] {
  const [mode, setMode] = useState<ThemeMode>(savedMode)

  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const theme = mode === 'auto' ? (system.matches ? 'dark' : 'light') : mode
      document.documentElement.dataset.theme = theme
      document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => (m.content = BAR_COLOR[theme]))
    }
    apply()
    try {
      localStorage.setItem(THEME_KEY, mode)
    } catch {
      /* armazenamento indisponível: o tema vale só nesta visita */
    }
    system.addEventListener('change', apply)
    return () => system.removeEventListener('change', apply)
  }, [mode])

  return [mode, useCallback(() => setMode((m) => NEXT[m]), [])]
}
