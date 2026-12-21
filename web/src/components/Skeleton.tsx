export function CatalogSkeleton() {
  return (
    <div className="skeleton-page" role="status" aria-label="Carregando catálogo de regras">
      <div className="skeleton-hero">
        <div className="skeleton skeleton-pill" />
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-line" />
      </div>
      <div className="skeleton-grid">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton-card">
            <div className="skeleton skeleton-card-title" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line short" />
          </div>
        ))}
      </div>
      <span className="sr-only">Carregando o catálogo de regras…</span>
    </div>
  )
}
