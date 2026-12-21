import { Icon } from './Icon'

/** Filtros em uso como chips removíveis. `value` vazio = filtro desligado. */
export function ActiveFilters({ filters }: { filters: { value: string; label?: string; clear: (value: '') => void }[] }) {
  const on = filters.filter((f) => f.value)
  if (on.length === 0) return null
  return (
    <div className="active-filters" role="group" aria-label="Filtros ativos">
      {on.map((f) => (
        <button key={f.label ?? f.value} type="button" className="filter-chip" aria-label={`Remover filtro ${f.label ?? f.value}`} onClick={() => f.clear('')}>
          {f.label ?? f.value}
          <Icon name="close" size={14} />
        </button>
      ))}
      {on.length > 1 && (
        <button type="button" className="link" onClick={() => on.forEach((f) => f.clear(''))}>
          Limpar tudo
        </button>
      )}
    </div>
  )
}
