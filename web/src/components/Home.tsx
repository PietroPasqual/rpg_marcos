import { useEffect, useMemo, useRef, useState } from 'react'
import { accountsEnabled } from '../api/accounts'
import { useSession } from '../state/session'
import { describeClasses } from '../domain/multiclass'
import type { Catalog } from '../api/types'
import { type Character } from '../domain/character'
import { createCharacter, deleteCharacter, downloadCharacter, duplicateCharacter, importCharacterFile, loadCharacters, restoreCharacter } from '../state/store'
import { derive } from '../domain/derive'
import { currentHp } from '../domain/play'
import { requiredIssues, validate } from '../domain/validation'
import { toast } from '../state/toast'
import { ConfirmButton } from './feedback'
import { Icon } from './Icon'
import { Notice } from './ui'

export function Home({ catalog, go }: { catalog: Catalog; go: (path: string) => void }) {
  const [characters, setCharacters] = useState<Character[]>(() => loadCharacters())
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const refresh = () => setCharacters(loadCharacters())
  const session = useSession()

  // A sincronização pode trazer ou remover fichas enquanto a lista está aberta.
  useEffect(() => {
    const onChanged = () => setCharacters(loadCharacters())
    window.addEventListener('characters-changed', onChanged)
    return () => window.removeEventListener('characters-changed', onChanged)
  }, [])

  const create = () => {
    go(`/c/${createCharacter().id}/class`)
  }

  const onImport = async (file: File | undefined) => {
    if (!file) return
    try {
      const imported = await importCharacterFile(file)
      setError(null)
      toast('Ficha importada')
      go(`/c/${imported.id}/sheet`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível importar o arquivo.')
    }
    if (fileInput.current) fileInput.current.value = ''
  }

  const pending = useMemo(() => new Map(characters.map((c) => [c.id, requiredIssues(validate(c, catalog))])), [characters, catalog])

  const stats = useMemo(() => new Map(characters.filter((c) => c.classSlug).map((c) => [c.id, derive(c, catalog)])), [characters, catalog])

  const summary = (c: Character) => {
    const species = catalog.species.find((s) => s.slug === c.speciesSlug)
    return [describeClasses(c, catalog.classes), species?.name].filter(Boolean).join(' · ')
  }

  return (
    <div className="home">
      <div className="home-head">
        <div>
          <h1>Meus personagens</h1>
          <p className="lead">Crie fichas de D&amp;D 5e (regras de 2024) passo a passo. Elas ficam salvas neste navegador; exporte para guardar uma cópia.</p>
        </div>
        <div className="head-actions">
          <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
          <button type="button" className="btn btn-ghost" onClick={() => fileInput.current?.click()}>
            Importar JSON
          </button>
          <button type="button" className="btn" onClick={create}>
            <Icon name="plus" size={18} />
            Novo personagem
          </button>
        </div>
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {accountsEnabled && !session && (
        <Notice>
          Suas fichas ficam só neste navegador. <a href="#/conta">Entre ou crie uma conta</a> para sincronizá-las entre aparelhos.
        </Notice>
      )}

      {characters.length === 0 ? (
        <div className="empty">
          <p><strong>Você ainda não criou nenhum personagem.</strong></p>
          <p className="muted">Monte sua ficha em poucos minutos com explicações em cada passo:</p>
          <ol className="onboard-grid">
            <li>
              <span className="onboard-num">1</span>
              <strong>Classe e Origem</strong>
              <span className="muted">Defina seu estilo de jogo, espécie e antecedente.</span>
            </li>
            <li>
              <span className="onboard-num">2</span>
              <strong>Atributos e Escolhas</strong>
              <span className="muted">Distribua pontos, perícias, talentos, magias e itens.</span>
            </li>
            <li>
              <span className="onboard-num">3</span>
              <strong>Ficha Pronta</strong>
              <span className="muted">Revise cálculos automáticos, salve ou imprima em PDF.</span>
            </li>
          </ol>
          <button type="button" className="btn" onClick={create}>
            Criar meu primeiro personagem
          </button>
        </div>
      ) : (
        <ul className="character-list">
          {characters.map((c) => {
            const todo = pending.get(c.id) ?? []
            const d = stats.get(c.id)
            return (
            <li key={c.id} className="character-card">
              <a href={`#/c/${c.id}/${todo[0]?.step ?? 'sheet'}`} className="character-main">
                <strong>{c.name || 'Personagem sem nome'}</strong>
                <span>{summary(c)}</span>
                {d && (
                  <span className="card-stats">
                    <span>Nível {d.plan.level}</span>
                    <span>CA {d.ac.value}</span>
                    <span>PV {currentHp(c.play, d.hp) < d.hp ? `${currentHp(c.play, d.hp)}/${d.hp}` : d.hp}</span>
                  </span>
                )}
                <span className={todo.length ? 'pending' : 'ok-text'}>{todo.length ? `Continuar: ${todo.length === 1 ? 'falta 1 escolha' : `faltam ${todo.length} escolhas`}` : 'Ficha completa'}</span>
                <small className="muted">Atualizado em {new Date(c.updatedAt).toLocaleDateString('pt-BR')}</small>
              </a>
              <div className="card-actions">
                <a className="btn btn-sm btn-ghost" href={`#/c/${c.id}/${todo.length ? 'sheet' : 'class'}`}>
                  {todo.length ? 'Ver ficha' : 'Editar'}
                </a>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    duplicateCharacter(c.id)
                    refresh()
                    toast('Cópia criada')
                  }}
                >
                  Duplicar
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => {
                    downloadCharacter(c)
                    toast('Ficha exportada em JSON')
                  }}>
                  Exportar
                </button>
                <ConfirmButton
                  label="Excluir"
                  confirmLabel="Excluir de vez?"
                  onConfirm={() => {
                    deleteCharacter(c.id)
                    refresh()
                    toast(`${c.name || 'Personagem'} foi excluído`, { undo: () => restoreCharacter(c) })
                  }}
                />
              </div>
            </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
