import { Component, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { dismissToast, useToasts } from '../state/toast'
import { Icon } from './Icon'

/** Ação destrutiva em dois cliques: o primeiro arma por 4 s, o segundo executa. */
export function ConfirmButton({ label, confirmLabel, onConfirm }: { label: string; confirmLabel: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])
  return (
    <button
      type="button"
      className={`btn btn-sm btn-danger ${armed ? 'is-armed' : ''}`}
      onBlur={() => setArmed(false)}
      onClick={() => {
        setArmed(!armed)
        if (armed) onConfirm()
      }}
    >
      <span aria-live="polite">{armed ? confirmLabel : label}</span>
    </button>
  )
}

export function Toasts() {
  const toasts = useToasts()
  return (
    <div className="toasts no-print" role="status" aria-live="polite">
      {toasts.map((t, i) => (
        <div key={t.id} className={`toast toast-${t.tone}`} style={{ '--i': i } as React.CSSProperties}>
          <Icon name={t.tone === 'ok' ? 'check' : 'alert'} />
          <span>{t.text}</span>
          {t.undo && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => {
                t.undo?.()
                dismissToast(t.id)
              }}
            >
              Desfazer
            </button>
          )}
          <button type="button" className="icon-btn" aria-label="Fechar aviso" onClick={() => dismissToast(t.id)}>
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
    </div>
  )
}

/** Esqueleto com a geometria da tela que está chegando. */
export function Skeleton({ kind, label }: { kind: 'page' | 'list'; label: string }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      {kind === 'page' ? (
        <div className="skeleton" aria-hidden="true">
          <span className="sk sk-hero" />
          <span className="sk sk-row" />
          <span className="sk sk-row" />
          <span className="sk sk-row" />
        </div>
      ) : (
        <div className="md-layout" aria-hidden="true">
          <div className="skeleton">
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} className="sk sk-row" />
            ))}
          </div>
          <span className="sk sk-panel" />
        </div>
      )}
    </div>
  )
}

/** Evita a tela branca: erro de renderização ou pedaço do site que não baixou (ex.: versão nova publicada). */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="notice notice-error" role="alert">
        <p>
          <strong>Esta tela não abriu.</strong> Suas fichas continuam salvas neste navegador. Recarregue a página; se o erro voltar, abra a lista de fichas e exporte uma cópia.
        </p>
        <button type="button" className="btn" onClick={() => location.reload()}>
          Recarregar
        </button>{' '}
        <a className="btn btn-ghost" href="#/">
          Ir para minhas fichas
        </a>
      </div>
    )
  }
}

export function ToTop() {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 420)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  if (!visible) return null
  return (
    <button type="button" className="icon-btn to-top no-print" aria-label="Voltar ao topo" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
      <Icon name="up" />
    </button>
  )
}

/** Cada dígito desliza até o valor novo; leitores de tela recebem só o texto final. */
export function RollingNumber({ value }: { value: string | number }) {
  const chars = [...String(value)]
  return (
    <>
      <span className="sr-only">{value}</span>
      <span className="rolling" aria-hidden="true">
        {chars.map((ch, i) => {
          const key = chars.length - i // conta da direita: a unidade continua sendo a unidade quando surge a dezena
          return /\d/.test(ch) ? (
            <span key={key} className="rolling-digit" style={{ '--d': ch } as React.CSSProperties}>
              {Array.from({ length: 10 }, (_, n) => (
                <span key={n}>{n}</span>
              ))}
            </span>
          ) : (
            <span key={`s${key}`}>{ch}</span>
          )
        })}
      </span>
    </>
  )
}

/** Marca em uma faixa rolável de que lado há mais conteúdo e mantém o item atual à vista. */
export function useEdgeScroll<T extends HTMLElement>(ref: RefObject<T | null>, current: unknown): void {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      el.toggleAttribute('data-more-left', el.scrollLeft > 4)
      el.toggleAttribute('data-more-right', el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(el)
    for (const child of el.children) observer.observe(child) // os itens crescem quando ganham selo
    return () => {
      el.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [ref])

  const first = useRef(true)
  useEffect(() => {
    const el = ref.current
    const item = el?.querySelector<HTMLElement>('.active, .current')
    if (el && item) el.scrollTo({ left: item.offsetLeft - el.offsetLeft - (el.clientWidth - item.offsetWidth) / 2, behavior: first.current ? 'auto' : 'smooth' })
    first.current = false
  }, [ref, current])
}
