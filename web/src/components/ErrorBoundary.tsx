import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/**
 * ErrorBoundary inspirado no Estanty para evitar tela branca em caso de estado inválido.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    /* Erro capturado para exibição segura */
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="error-boundary">
        <span className="eyebrow-pill">Erro inesperado</span>
        <h2>Algo saiu do esperado no Grimório</h2>
        <p className="muted">Suas fichas continuam salvas no navegador. Você pode recarregar a página ou voltar ao início.</p>
        <pre className="error-boundary-detail">{this.state.error.message}</pre>
        <div className="head-actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              this.setState({ error: null })
              location.hash = '#/'
            }}
          >
            Voltar ao início
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => window.location.reload()}>
            Recarregar página
          </button>
        </div>
      </div>
    )
  }
}
