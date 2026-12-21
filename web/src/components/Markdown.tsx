import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

// Separado de ui.tsx para que a tela inicial não carregue o interpretador de Markdown.
export function Markdown({ children }: { children: string }) {
  return (
    <div className="md">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  )
}
