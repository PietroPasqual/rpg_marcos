import { useEffect, useMemo, useRef, useState } from 'react'
import { searchCatalog, type SearchResult } from '../api/client'
import type { Catalog } from '../api/types'
import { ENTITY_LABEL, searchResultHref } from '../book/sections'
import { describeClasses } from '../domain/multiclass'
import { newCharacter, type Character } from '../domain/character'
import { loadCharacters, saveCharacter } from '../state/store'
import type { DrawerItem } from './DetailDrawer'
import { BookOpenIcon, CloseIcon, ExternalLinkIcon, PlusIcon, ScrollTextIcon, SearchIcon, SparklesIcon } from './Icons'

interface CommandPaletteProps {
  open: boolean
  catalog: Catalog | null
  onClose: () => void
  onNavigate: (path: string) => void
  onOpenDrawer: (item: DrawerItem) => void
  onCycleTheme: () => void
}

interface PaletteEntry {
  key: string
  group: string
  title: string
  subtitle?: string
  kind: 'action' | 'character' | 'catalog'
  onSelect: () => void
  href?: string
}

export function CommandPalette({ open, catalog, onClose, onNavigate, onOpenDrawer, onCycleTheme }: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [characters, setCharacters] = useState<Character[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setCharacters(loadCharacters())
    setQuery('')
    setResults([])
    setActiveIndex(0)
    const id = window.setTimeout(() => inputRef.current?.focus(), 20)
    return () => window.clearTimeout(id)
  }, [open])

  useEffect(() => {
    if (!open) return
    const q = query.trim()
    if (q.length < 2) {
      setResults([])
      setSearching(false)
      return
    }
    let cancelled = false
    setSearching(true)
    const timer = window.setTimeout(() => {
      searchCatalog(q, 5)
        .then((res) => {
          if (cancelled) return
          const flat = Object.values(res.results_by_type).flat()
          setResults(flat.slice(0, 14))
          setSearching(false)
        })
        .catch(() => {
          if (!cancelled) {
            setResults([])
            setSearching(false)
          }
        })
    }, 180)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [open, query])

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase()
    const list: PaletteEntry[] = []

    const matchingChars = characters.filter((c) => !q || (c.name || 'personagem sem nome').toLowerCase().includes(q))
    for (const c of matchingChars.slice(0, 5)) {
      list.push({
        key: `char-${c.id}`,
        group: 'Suas fichas',
        title: c.name || 'Personagem sem nome',
        subtitle: catalog ? describeClasses(c, catalog.classes) : 'Abrir ficha',
        kind: 'character',
        onSelect: () => {
          onClose()
          onNavigate(`/c/${c.id}/sheet`)
        },
      })
    }

    if (results.length > 0 && catalog) {
      const parentOf = (slug: string) => catalog.featureOptions.find((o) => o.slug === slug)?.parent_class_slug
      for (const r of results) {
        const href = searchResultHref(r.entity_type, r.slug, parentOf)
        list.push({
          key: `cat-${r.entity_type}-${r.slug}`,
          group: ENTITY_LABEL[r.entity_type] ?? 'Livro de Regras',
          title: r.name,
          subtitle: r.summary.slice(0, 88),
          kind: 'catalog',
          href,
          onSelect: () => {
            onClose()
            onOpenDrawer({
              entityType: r.entity_type,
              slug: r.slug,
              name: r.name,
              summary: r.summary,
              href,
            })
          },
        })
      }
    }

    const actions: PaletteEntry[] = [
      {
        key: 'act-new',
        group: 'Ações rápidas',
        title: 'Criar novo personagem',
        subtitle: 'Inicia o assistente passo a passo',
        kind: 'action',
        onSelect: () => {
          const character = newCharacter()
          saveCharacter(character)
          onClose()
          onNavigate(`/c/${character.id}/class`)
        },
      },
      {
        key: 'act-book',
        group: 'Ações rápidas',
        title: 'Abrir Livro de Regras (SRD 5.2.1)',
        subtitle: 'Classes, magias, equipamento, monstros e glossário',
        kind: 'action',
        onSelect: () => {
          onClose()
          onNavigate('/livro')
        },
      },
      {
        key: 'act-theme',
        group: 'Ações rápidas',
        title: 'Alternar tema visual (Auto / Escuro / Claro)',
        subtitle: 'Troca entre Pergaminho e Grimório Noturno',
        kind: 'action',
        onSelect: () => {
          onCycleTheme()
          onClose()
        },
      },
    ]

    for (const act of actions) {
      if (!q || act.title.toLowerCase().includes(q) || (act.subtitle?.toLowerCase().includes(q) ?? false)) {
        list.push(act)
      }
    }

    return list
  }, [characters, catalog, query, results, onClose, onNavigate, onOpenDrawer, onCycleTheme])

  useEffect(() => {
    setActiveIndex(0)
  }, [entries.length, query])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((i) => (entries.length ? (i + 1) % entries.length : 0))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((i) => (entries.length ? (i - 1 + entries.length) % entries.length : 0))
      } else if (e.key === 'Enter' && entries[activeIndex]) {
        e.preventDefault()
        entries[activeIndex]!.onSelect()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, entries, activeIndex, onClose])

  if (!open) return null

  const grouped = new Map<string, { entry: PaletteEntry; idx: number }[]>()
  entries.forEach((entry, idx) => {
    const bucket = grouped.get(entry.group) ?? []
    bucket.push({ entry, idx })
    grouped.set(entry.group, bucket)
  })

  return (
    <div className="palette-backdrop no-print" onClick={onClose} role="presentation">
      <div className="palette-dialog" role="dialog" aria-modal="true" aria-label="Busca rápida do Grimório" onClick={(e) => e.stopPropagation()}>
        <div className="palette-input-row">
          <SearchIcon size={18} className="palette-ico" />
          <input
            ref={inputRef}
            type="search"
            className="palette-input"
            placeholder="Buscar magias, regras, talentos, monstros ou fichas…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar no Grimório"
          />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar busca">
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="palette-results" role="listbox">
          {searching && <p className="palette-status">Consultando o SRD 5.2.1…</p>}
          {!searching && entries.length === 0 && (
            <p className="palette-status">Nenhum resultado para “{query.trim()}”.</p>
          )}
          {[...grouped.entries()].map(([group, items]) => (
            <div key={group} className="palette-group">
              <div className="palette-group-title">{group}</div>
              {items.map(({ entry, idx }) => (
                <div key={entry.key} className={`palette-item-wrap ${idx === activeIndex ? 'is-active' : ''}`}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={idx === activeIndex}
                    className="palette-item"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={entry.onSelect}
                  >
                    <span className="palette-item-icon">
                      {entry.kind === 'character' ? (
                        <ScrollTextIcon size={15} />
                      ) : entry.kind === 'catalog' ? (
                        <BookOpenIcon size={15} />
                      ) : entry.key === 'act-new' ? (
                        <PlusIcon size={15} />
                      ) : (
                        <SparklesIcon size={15} />
                      )}
                    </span>
                    <span className="palette-item-text">
                      <strong>{entry.title}</strong>
                      {entry.subtitle && <small>{entry.subtitle}</small>}
                    </span>
                    {entry.kind === 'catalog' && <span className="palette-hint">Prévia</span>}
                  </button>
                  {entry.href && (
                    <a
                      href={entry.href}
                      className="palette-ext"
                      title="Abrir página completa no Livro"
                      aria-label={`Abrir ${entry.title} no Livro de Regras`}
                      onClick={onClose}
                    >
                      <ExternalLinkIcon size={14} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>

        <footer className="palette-foot">
          <span><kbd>↑</kbd> <kbd>↓</kbd> navegar</span>
          <span><kbd>Enter</kbd> abrir prévia</span>
          <span><kbd>Esc</kbd> fechar</span>
        </footer>
      </div>
    </div>
  )
}
