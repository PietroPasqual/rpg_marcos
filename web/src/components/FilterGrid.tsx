import { useState, type ReactNode } from 'react'

/** Grade de filtros: sempre aberta no computador; no celular fica atrás de um botão para a lista aparecer logo. */
export function FilterGrid({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={`filters ${open ? 'is-open' : ''}`}>
      <button type="button" className="btn btn-sm btn-ghost filters-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Ocultar filtros' : 'Filtros'}
      </button>
      <div className="filter-grid">{children}</div>
    </div>
  )
}
