import { useEffect, useMemo, useRef, useState } from 'react'
import { accountsEnabled } from '../api/accounts'
import type { Catalog } from '../api/types'
import { newCharacter, type Character } from '../domain/character'
import { derive } from '../domain/derive'
import { describeClasses } from '../domain/multiclass'
import { requiredIssues, validate } from '../domain/validation'
import { useSession } from '../state/session'
import { deleteCharacter, downloadCharacter, duplicateCharacter, importCharacterFile, loadCharacters, saveCharacter } from '../state/store'
import { ConfirmButton } from './ConfirmButton'
import { CheckIcon, CopyIcon, DownloadIcon, EditIcon, HeartIcon, PlusIcon, ShieldIcon, TrashIcon, UploadIcon } from './Icons'
import { useToast } from './Toast'
import { Notice } from './ui'

export function Home({ catalog, go }: { catalog: Catalog; go: (path: string) => void }) {
  const [characters, setCharacters] = useState<Character[]>(() => loadCharacters())
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const refresh = () => setCharacters(loadCharacters())
  const session = useSession()
  const { notify } = useToast()

  // A sincronização pode trazer ou remover fichas enquanto a lista está aberta.
  useEffect(() => {
    const onChanged = () => setCharacters(loadCharacters())
    window.addEventListener('characters-changed', onChanged)
    return () => window.removeEventListener('characters-changed', onChanged)
  }, [])

  const cards = useMemo(() => {
    return characters.map((c) => {
      const species = catalog.species.find((s) => s.slug === c.speciesSlug)
      const summary = [describeClasses(c, catalog.classes), species?.name].filter(Boolean).join(' · ')
      try {
        const derived = derive(c, catalog)
        const pending = requiredIssues(validate(c, catalog)).length
        return { character: c, summary, ac: derived.ac.value, hp: derived.hp, level: derived.plan.level, pending }
      } catch {
        return { character: c, summary, ac: null, hp: null, level: null, pending: 0 }
      }
    })
  }, [characters, catalog])

  const create = () => {
    const character = newCharacter()
    saveCharacter(character)
    go(`/c/${character.id}/class`)
  }

  const onImport = async (file: File | undefined) => {
    if (!file) return
    try {
      const imported = await importCharacterFile(file)
      setError(null)
      notify(`Ficha "${imported.name || 'Importada'}" carregada.`, 'success')
      go(`/c/${imported.id}/sheet`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível importar o arquivo.')
    }
    if (fileInput.current) fileInput.current.value = ''
  }

  return (
    <div className="home">
      <div className="home-head">
        <div className="home-head-copy">
          <span className="eyebrow-pill">SRD 5.2.1 · Regras 2024</span>
          <h1>Meus personagens</h1>
          <p className="lead">Crie fichas de D&amp;D 5e passo a passo com cálculos automáticos. Tudo fica salvo no navegador e pronto para impressão em PDF.</p>
        </div>
        <div className="head-actions">
          <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
          <button type="button" className="btn btn-ghost" onClick={() => fileInput.current?.click()}>
            <UploadIcon size={15} />
            <span>Importar JSON</span>
          </button>
          <button type="button" className="btn" onClick={create}>
            <PlusIcon size={16} />
            <span>Novo personagem</span>
          </button>
        </div>
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {accountsEnabled && !session && (
        <Notice>
          Suas fichas ficam só neste navegador. <a href="#/conta">Entre ou crie uma conta</a> para sincronizá-las entre aparelhos.
        </Notice>
      )}

      {cards.length === 0 ? (
        <div className="empty">
          <span className="eyebrow-pill">Primeira jornada</span>
          <p className="empty-title"><strong>Você ainda não criou nenhum personagem.</strong></p>
          <p className="muted">Monte sua ficha em poucos minutos com explicações em cada passo:</p>
          <ol className="onboard-grid">
            <li>
              <span className="onboard-num">I</span>
              <strong>Classe e Origem</strong>
              <span className="muted">Defina seu estilo de jogo, espécie e antecedente.</span>
            </li>
            <li>
              <span className="onboard-num">II</span>
              <strong>Atributos e Escolhas</strong>
              <span className="muted">Distribua pontos, perícias, talentos, magias e itens.</span>
            </li>
            <li>
              <span className="onboard-num">III</span>
              <strong>Ficha Pronta</strong>
              <span className="muted">Revise cálculos automáticos, salve ou imprima em PDF.</span>
            </li>
          </ol>
          <button type="button" className="btn" onClick={create}>
            <PlusIcon size={16} />
            <span>Criar meu primeiro personagem</span>
          </button>
        </div>
      ) : (
        <ul className="character-list">
          {cards.map(({ character: c, summary, ac, hp, level, pending }) => (
            <li key={c.id} className="character-card">
              <a href={`#/c/${c.id}/sheet`} className="character-main">
                <div className="character-title-row">
                  <strong>{c.name || 'Personagem sem nome'}</strong>
                  {pending === 0 && c.classSlug ? (
                    <span className="status-pill status-ok">
                      <CheckIcon size={12} /> Pronta
                    </span>
                  ) : (
                    <span className="status-pill status-warn">{pending} pendência{pending === 1 ? '' : 's'}</span>
                  )}
                </div>
                <span className="character-sub">{summary || 'Sem classe definida'}</span>
                <div className="character-kpis">
                  {level ? <span className="kpi-pill">Nív. {level}</span> : null}
                  {ac !== null && (
                    <span className="kpi-pill">
                      <ShieldIcon size={12} /> CA {ac}
                    </span>
                  )}
                  {hp !== null && (
                    <span className="kpi-pill">
                      <HeartIcon size={12} /> PV {hp}
                    </span>
                  )}
                  <small className="muted">Atualizado em {new Date(c.updatedAt).toLocaleDateString('pt-BR')}</small>
                </div>
              </a>
              <div className="card-actions">
                <a className="btn btn-sm btn-ghost" href={`#/c/${c.id}/class`}>
                  <EditIcon size={14} />
                  <span>Editar</span>
                </a>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    duplicateCharacter(c.id)
                    refresh()
                    notify(`Ficha "${c.name || 'Personagem'}" duplicada.`, 'success')
                  }}
                >
                  <CopyIcon size={14} />
                  <span>Duplicar</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    downloadCharacter(c)
                    notify('Arquivo JSON exportado.', 'info')
                  }}
                >
                  <DownloadIcon size={14} />
                  <span>Exportar</span>
                </button>
                <ConfirmButton
                  confirmLabel="Excluir?"
                  title={`Excluir ${c.name || 'este personagem'}`}
                  onConfirm={() => {
                    deleteCharacter(c.id)
                    refresh()
                    notify(`Ficha "${c.name || 'Personagem'}" excluída.`, 'warn')
                  }}
                >
                  <TrashIcon size={14} />
                  <span>Excluir</span>
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
