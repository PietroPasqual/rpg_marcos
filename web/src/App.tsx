import { flushSync } from 'react-dom'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { loadCatalog } from './api/client'
import type { Catalog } from './api/types'
import { accountsEnabled } from './api/accounts'
import type { BuilderStep } from './components/Builder'
import { CommandPalette } from './components/CommandPalette'
import { ErrorBoundary, Skeleton, Toasts, ToTop } from './components/feedback'
import { Home } from './components/Home'
import { Icon } from './components/Icon'
import { Notice } from './components/ui'
import { STEPS } from './domain/validation'
import { createCharacter } from './state/store'
import { useTheme } from './state/theme'
import { startAutoSync, useSession, useSyncState } from './state/sync'

// O livro e o assistente (com o interpretador de Markdown) só baixam quando alguém os abre.
const loadBook = () => import('./book/BookApp')
const loadBuilder = () => import('./components/Builder')
const Account = lazy(() => import('./components/Account').then((m) => ({ default: m.Account })))
const BookApp = lazy(() => loadBook().then((m) => ({ default: m.BookApp })))
const BookDrawer = lazy(() => import('./book/BookDrawer'))
const Builder = lazy(() => loadBuilder().then((m) => ({ default: m.Builder })))

const THEME_LABEL = { auto: 'automático', dark: 'escuro', light: 'claro' }
const THEME_ICON = { auto: 'auto', dark: 'moon', light: 'sun' } as const

type Route = { name: 'home' } | { name: 'account' } | { name: 'builder'; id: string; step: BuilderStep } | { name: 'book'; segments: string[] }

const STEP_IDS = new Set<string>([...STEPS.map((s) => s.id), 'sheet'])

function parseHash(): Route {
  const [kind, id, step] = location.hash.replace(/^#\/?/, '').split('/')
  if (kind === 'livro') {
    const clean = location.hash.replace(/^#\/?livro\/?/, '').split('?')[0] ?? ''
    return { name: 'book', segments: clean.split('/').filter(Boolean).map(decodeURIComponent) }
  }
  if (kind === 'conta' && accountsEnabled) return { name: 'account' }
  if (kind === 'c' && id) return { name: 'builder', id, step: STEP_IDS.has(step ?? '') ? (step as BuilderStep) : 'class' }
  return { name: 'home' }
}

function useRoute(): [Route, (path: string) => void] {
  const [route, setRoute] = useState<Route>(parseHash)
  useEffect(() => {
    const onChange = () => {
      const update = () => flushSync(() => setRoute(parseHash()))
      if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) update()
      else document.startViewTransition(update).ready.catch(() => {}) // interrompida por outra navegação: tudo bem
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  const go = useCallback((path: string) => {
    location.hash = path
  }, [])
  return [route, go]
}

export default function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [route, go] = useRoute()
  const [theme, cycleTheme] = useTheme()
  const session = useSession()
  const sync = useSyncState()

  const [searching, setSearching] = useState(false)
  const [reference, setReference] = useState<string | null>(null)

  useEffect(() => startAutoSync(), [])

  // Com a primeira tela pronta, adianta o download das próximas para que abram na hora.
  useEffect(() => {
    if (!catalog) return
    const timer = setTimeout(() => void Promise.all([loadBuilder(), loadBook()]).catch(() => {}), 800)
    return () => clearTimeout(timer)
  }, [catalog])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearching((open) => !open)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Sair da tela (inclusive pelo botão voltar) fecha o painel de consulta.
  useEffect(() => setReference(null), [route])

  const inBuilder = route.name === 'builder'
  const openBook = useCallback(
    (href: string) => {
      if (inBuilder) setReference(href)
      else location.hash = href
    },
    [inBuilder],
  )
  const create = useCallback(() => go(`/c/${createCharacter().id}/class`), [go])
  const closeSearch = useCallback(() => setSearching(false), [])
  const openSearch = useCallback(() => setSearching(true), [])
  const inSheets = route.name === 'home' || inBuilder
  const syncText = sync.phase === 'syncing' ? 'em andamento' : sync.phase === 'error' ? 'com erro' : 'em dia'

  useEffect(() => {
    let cancelled = false
    setError(null)
    loadCatalog()
      .then((loaded) => !cancelled && setCatalog(loaded))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : 'Erro ao carregar o catálogo.'))
    return () => {
      cancelled = true
    }
  }, [attempt])

  return (
    <div className="app">
      <header className="app-bar no-print">
        <a href="#/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="20" height="20" fill="none">
              <polygon points="16,3 28,10 28,22 16,29 4,22 4,10" stroke="currentColor" strokeWidth="2.2" />
              <polygon points="16,8 23,16 16,24 9,16" fill="currentColor" opacity="0.88" />
            </svg>
          </span>
          <span className="brand-text">
            <strong>Grimório 5e</strong>
            <small>Fichas &amp; Regras · 2024</small>
          </span>
        </a>
        <nav className="app-nav" aria-label="Principal">
          <a href="#/" className={inSheets ? 'active' : ''}>
            Fichas
          </a>
          <a href="#/livro" className={route.name === 'book' ? 'active' : ''}>
            Livro de Regras
          </a>
          {accountsEnabled && (
            <a href="#/conta" className={`account-link ${route.name === 'account' ? 'active' : ''}`} title={session ? `Conectado como ${session.email}` : 'Entrar para sincronizar'}>
              {session ? (
                <>
                  <span className={`sync-dot sync-${sync.phase}`} aria-hidden="true" />
                  <span className="sr-only">Sincronização: {syncText}. </span>
                  Conta
                </>
              ) : (
                'Entrar'
              )}
            </a>
          )}
        </nav>
        <div className="bar-tools">
          <button type="button" className="search-trigger" onClick={openSearch}>
            <Icon name="search" size={16} />
            Buscar
            <kbd>{/Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘ K' : 'Ctrl K'}</kbd>
          </button>
          <button type="button" className="icon-btn" onClick={cycleTheme} title={`Tema ${THEME_LABEL[theme]}`} aria-label={`Alternar tema (atual: ${THEME_LABEL[theme]})`}>
            <Icon name={THEME_ICON[theme]} />
          </button>
        </div>
      </header>
      <div className="app-content">
        <ErrorBoundary key={route.name}>
        {error && (
          <Notice tone="error">
            {error}{' '}
            <button type="button" className="btn btn-sm" onClick={() => setAttempt((n) => n + 1)}>
              Tentar de novo
            </button>
          </Notice>
        )}
        {!catalog && !error && route.name !== 'account' && <Skeleton kind="page" label="Carregando o catálogo de regras…" />}
        <Suspense fallback={<Skeleton kind="page" label="Carregando a tela…" />}>
        {route.name === 'account' && <Account />}
        {catalog && route.name === 'home' && <Home catalog={catalog} go={go} />}
        {catalog && route.name === 'builder' && <Builder key={route.id} catalog={catalog} id={route.id} step={route.step} go={go} onSearch={openSearch} />}
        {catalog && route.name === 'book' && <BookApp catalog={catalog} segments={route.segments} />}
        {catalog && reference && <BookDrawer href={reference} catalog={catalog} onNavigate={setReference} onClose={() => setReference(null)} />}
        </Suspense>
        </ErrorBoundary>
      </div>
      <footer className="app-foot no-print">
        <small>
          Este trabalho inclui material do System Reference Document 5.2.1 (“SRD 5.2.1”) da Wizards of the Coast LLC, disponível em{' '}
          <a href="https://www.dndbeyond.com/srd" target="_blank" rel="noreferrer">
            dndbeyond.com/srd
          </a>
          , licenciado sob{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noreferrer">
            Creative Commons Attribution 4.0
          </a>
          . Compatível com a quinta edição.
        </small>
      </footer>
      <nav className="bottom-nav no-print" aria-label="Principal (celular)">
        <a href="#/" className={inSheets ? 'active' : ''}>
          <Icon name="sheet" size={22} />
          Fichas
        </a>
        <a href="#/livro" className={route.name === 'book' ? 'active' : ''}>
          <Icon name="book" size={22} />
          Livro
        </a>
        <button type="button" onClick={openSearch}>
          <Icon name="search" size={22} />
          Buscar
        </button>
        {accountsEnabled && (
          <a href="#/conta" className={route.name === 'account' ? 'active' : ''}>
            <Icon name="user" size={22} />
            {session ? 'Conta' : 'Entrar'}
            {session && <span className={`sync-dot sync-${sync.phase}`} role="img" aria-label={`Sincronização ${syncText}`} />}
          </a>
        )}
      </nav>
      <ToTop />
      <Toasts />
      {searching && <CommandPalette catalog={catalog} accounts={accountsEnabled} onClose={closeSearch} onCreate={create} onTheme={cycleTheme} onBook={openBook} />}
    </div>
  )
}
