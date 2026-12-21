import { useEffect, useRef } from 'react'
import type { Catalog } from '../api/types'
import { Icon } from '../components/Icon'
import { BookSection } from './BookApp'

/** Consulta um verbete por cima da tela atual, sem sair da ficha. Links do livro continuam dentro do painel. */
export default function BookDrawer({ href, catalog, onNavigate, onClose }: { href: string; catalog: Catalog; onNavigate: (href: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const [id = '', slug] = href
    .replace(/^#\/livro\/?/, '')
    .split('?')[0]!
    .split('/')
    .map(decodeURIComponent)

  useEffect(() => dialog.current?.showModal(), [])
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0
  }, [href])

  return (
    <dialog ref={dialog} className="drawer" aria-label="Consulta ao Livro de Regras" onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()}>
      <header className="drawer-head">
        <h2>Consulta rápida</h2>
        <a className="btn btn-sm btn-ghost" href={href}>
          Abrir no livro
        </a>
        <button type="button" className="icon-btn" aria-label="Fechar consulta" onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      <div
        ref={body}
        className="drawer-body"
        onClickCapture={(e) => {
          const link = (e.target as Element).closest('a')?.getAttribute('href')
          // só verbetes: índices de seção não têm o que mostrar aqui e abrem no livro
          if (!link || !/^#\/livro\/[^/?]+\/[^/?]+/.test(link) || e.ctrlKey || e.metaKey) return
          e.preventDefault()
          onNavigate(link)
        }}
      >
        <BookSection key={id} id={id} slug={slug} catalog={catalog} />
      </div>
    </dialog>
  )
}
