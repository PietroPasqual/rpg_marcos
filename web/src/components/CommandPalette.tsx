import { useEffect, useMemo, useRef, useState } from 'react'
import { searchCatalog, type SearchResponse } from '../api/client'
import type { Catalog } from '../api/types'
import { BOOK_SECTIONS, ENTITY_LABEL, bookHref, searchResultHref } from '../book/sections'
import { describeClasses } from '../domain/multiclass'
import { loadCharacters } from '../state/store'
import { Icon, type IconName } from './Icon'

interface Item {
  id: string
  group: string
  icon: IconName
  label: string
  hint?: string
  run: () => void
}

interface Props {
  catalog: Catalog | null
  accounts: boolean
  onClose: () => void
  onCreate: () => void
  onTheme: () => void
  /** Abre um verbete do livro: no assistente vai para o painel lateral, nas outras telas navega. */
  onBook: (href: string) => void
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Montado só enquanto aberto; o <dialog> nativo cuida do foco preso e do Esc. */
export function CommandPalette({ catalog, accounts, onClose, onCreate, onTheme, onBook }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [found, setFound] = useState<SearchResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [characters] = useState(loadCharacters)
  const term = query.trim()

  useEffect(() => dialog.current?.showModal(), [])

  useEffect(() => {
    setActive(0)
    setError(null)
    if (term.length < 2) {
      setFound(null)
      return
    }
    let cancelled = false
    const timer = setTimeout(() => {
      searchCatalog(term, 5)
        .then((r) => !cancelled && setFound(r))
        .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : 'Erro na busca.'))
    }, 180)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [term])

  const items = useMemo<Item[]>(() => {
    const to = (href: string) => () => {
      location.hash = href
    }
    const local: Item[] = [
      { id: 'new', group: 'Ações', icon: 'plus', label: 'Criar personagem', run: onCreate },
      { id: 'home', group: 'Ações', icon: 'sheet', label: 'Abrir minhas fichas', run: to('#/') },
      { id: 'theme', group: 'Ações', icon: 'moon', label: 'Alternar tema', run: onTheme },
      ...(accounts ? [{ id: 'account', group: 'Ações', icon: 'user' as const, label: 'Conta e sincronização', run: to('#/conta') }] : []),
      ...characters.map<Item>((c) => ({
        id: `c-${c.id}`,
        group: 'Personagens',
        icon: 'shield',
        label: c.name || 'Personagem sem nome',
        hint: catalog ? describeClasses(c, catalog.classes) : undefined,
        run: to(`#/c/${c.id}/sheet`),
      })),
      ...BOOK_SECTIONS.map<Item>((s) => ({ id: `s-${s.id}`, group: 'Livro de Regras', icon: 'book', label: s.label, run: to(bookHref(s.id)) })),
    ]
    const q = plain(term)
    const parentOf = (slug: string) => catalog?.featureOptions.find((o) => o.slug === slug)?.parent_class_slug
    const results = Object.entries(found?.results_by_type ?? {}).flatMap(([type, rows]) =>
      rows.map<Item>((r) => ({
        id: `r-${type}-${r.slug}`,
        group: ENTITY_LABEL[type] ?? type,
        icon: 'book',
        label: r.name,
        hint: r.summary,
        run: () => onBook(searchResultHref(type, r.slug, parentOf)),
      })),
    )
    return [...local.filter((i) => plain(i.label).includes(q)), ...results]
  }, [term, found, characters, catalog, accounts, onCreate, onTheme, onBook])

  const index = Math.min(active, items.length - 1)
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [index, items])

  const choose = (item: Item | undefined) => {
    if (!item) return
    onClose()
    item.run()
  }
  const searching = term.length >= 2 && !error && found?.query !== term

  return (
    <dialog ref={dialog} className="palette" aria-label="Busca global" onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()}>
      <div className="palette-field">
        <Icon name="search" />
        <input
          type="text"
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={items[index] ? `p-${items[index].id}` : undefined}
          aria-label="Buscar fichas, ações e regras"
          placeholder="Fichas, ações ou regras (ex.: fireball)"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              if (items.length) setActive((index + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length)
            } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              choose(items[index])
            }
          }}
        />
        <button type="button" className="icon-btn" aria-label="Fechar busca" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div ref={list} id="palette-list" className="palette-list" role="listbox" aria-label="Resultados">
        {items.map((item, i) => (
          <div key={item.id} role="presentation">
            {item.group !== items[i - 1]?.group && (
              <div className="palette-group" role="presentation">
                {item.group}
              </div>
            )}
            <div id={`p-${item.id}`} role="option" aria-selected={i === index} className="palette-item" onMouseMove={() => i !== index && setActive(i)} onClick={() => choose(item)}>
              <Icon name={item.icon} />
              <span className="palette-text">
                <span>{item.label}</span>
                {item.hint && <small>{item.hint}</small>}
              </span>
            </div>
          </div>
        ))}
        {error ? (
          <p className="palette-empty">{error}</p>
        ) : (
          items.length === 0 && <p className="palette-empty">{searching ? 'Buscando…' : `Nada encontrado para “${term}”. Os nomes do livro estão em inglês.`}</p>
        )}
      </div>
    </dialog>
  )
}
