import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Catalog } from '../api/types'
import type { Character } from '../domain/character'
import { autofill } from '../domain/autofill'
import { derive, formatBonus } from '../domain/derive'
import { describeClasses } from '../domain/multiclass'
import { prune } from '../domain/prune'
import { ABILITIES, ABILITY_LABEL } from '../domain/srd'
import { STEPS, requiredIssues, validate, type StepId } from '../domain/validation'
import { downloadCharacter, loadCharacters, saveCharacter } from '../state/store'
import { Sheet } from './Sheet'
import { AbilitiesStep } from './steps/AbilitiesStep'
import { ChoicesStep } from './steps/ChoicesStep'
import { ClassStep } from './steps/ClassStep'
import { DetailsStep } from './steps/DetailsStep'
import { EquipmentStep } from './steps/EquipmentStep'
import { OriginStep } from './steps/OriginStep'
import { SpellsStep } from './steps/SpellsStep'
import type { StepProps } from './steps/types'
import { RollingNumber, useEdgeScroll } from './feedback'
import { Icon } from './Icon'
import { Notice, TermHint } from './ui'
import { currentHp, type Play } from '../domain/play'
import { dismissToast, toast } from '../state/toast'

export type BuilderStep = StepId | 'sheet'

const STEP_VIEWS: Record<StepId, (props: StepProps) => React.JSX.Element | null> = {
  class: ClassStep,
  origin: OriginStep,
  abilities: AbilitiesStep,
  choices: ChoicesStep,
  spells: SpellsStep,
  equipment: EquipmentStep,
  details: DetailsStep,
}

// Cada etapa é um componente próprio (com seus hooks); chamá-la como função quebraria as regras dos hooks.
function StepView({ step, ...props }: StepProps & { step: StepId }) {
  const View = STEP_VIEWS[step]
  return <View {...props} />
}

/** Resumo em painel inferior, para o celular (no computador ele fica fixo ao lado). */
function Sheetlet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => dialog.current?.showModal(), [])
  return (
    <dialog ref={dialog} className="drawer" aria-label="Resumo do personagem" onClose={onClose} onClick={(e) => e.target === dialog.current && onClose()}>
      <header className="drawer-head">
        <h2>Resumo</h2>
        <button type="button" className="icon-btn" aria-label="Fechar resumo" onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      <div className="drawer-body">{children}</div>
    </dialog>
  )
}

const ORDER: BuilderStep[] = [...STEPS.map((s) => s.id), 'sheet']

export function Builder({ catalog, id, step, go, onSearch }: { catalog: Catalog; id: string; step: BuilderStep; go: (path: string) => void; onSearch: () => void }) {
  const [character, setCharacter] = useState<Character | null>(() => loadCharacters().find((c) => c.id === id) ?? null)
  const [saveFailed, setSaveFailed] = useState(false)
  const steps = useRef<HTMLOListElement>(null)
  useEdgeScroll(steps, step)

  const [showSummary, setShowSummary] = useState(false)
  const undoable = useRef(0)

  const change = useCallback(
    (mutate: (c: Character) => Character) => {
      dismissToast(undoable.current) // depois de uma edição, desfazer o preenchimento apagaria essa edição
      setCharacter((prev) => (prev ? { ...prune(mutate(prev), catalog), updatedAt: new Date().toISOString() } : prev))
    },
    [catalog],
  )

  useEffect(() => {
    if (character) setSaveFailed(!saveCharacter(character))
  }, [character])

  // A sincronização pode trazer uma versão mais nova desta ficha (ou excluí-la) enquanto ela está aberta:
  // sem recarregar, a próxima edição gravaria a cópia antiga por cima da versão do outro aparelho.
  useEffect(() => {
    const onChanged = () => {
      const stored = loadCharacters().find((c) => c.id === id) ?? null
      setCharacter((prev) => (!stored ? null : !prev || stored.updatedAt > prev.updatedAt ? stored : prev))
    }
    window.addEventListener('characters-changed', onChanged)
    return () => window.removeEventListener('characters-changed', onChanged)
  }, [id])

  const derived = useMemo(() => (character ? derive(character, catalog) : null), [character, catalog])
  const issues = useMemo(() => (character ? validate(character, catalog) : []), [character, catalog])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [step])

  if (!character || !derived) {
    return (
      <Notice tone="error">
        Não encontrei esse personagem neste navegador.{' '}
        <a href="#/">Voltar para a lista</a>
      </Notice>
    )
  }

  const goStep = (next: BuilderStep) => {
    setShowSummary(false)
    go(`/c/${id}/${next}`)
  }
  const onPlay = (play: Play, message?: string) => {
    const before = character.play
    change((c) => ({ ...c, play }))
    if (message) undoable.current = toast(message, { undo: () => change((c) => ({ ...c, play: before })) })
  }
  const fillMissing = () => {
    const before = character
    change((c) => autofill(c, catalog))
    undoable.current = toast('Escolhas que faltavam foram preenchidas', { undo: () => change(() => before) })
  }
  const index = ORDER.indexOf(step)
  const required = requiredIssues(issues)
  const pendingByStep = (s: StepId) => required.filter((i) => i.step === s).length
  const stepProps: StepProps = { character, derived, catalog, change }

  const hp = currentHp(character.play, derived.hp)
  const summary = (
    <>
      <h2>{character.name || 'Resumo'}</h2>
      <p className="muted">
        {describeClasses(character, catalog.classes)}
        {derived.plan.species ? ` · ${derived.plan.species.name}` : ''}
      </p>
      <div className="summary-stats">
        <div>
          <TermHint label="CA" tip="Classe de Armadura: quanto maior, mais difícil acertar você." />
          <strong><RollingNumber value={derived.ac.value} /></strong>
        </div>
        <div>
          <TermHint label="PV" tip="Pontos de Vida máximos do personagem." />
          <strong><RollingNumber value={derived.hp} /></strong>
        </div>
        <div>
          <TermHint label="Vel." tip="Deslocamento base por turno (em pés)." />
          <strong><RollingNumber value={derived.speed} /></strong>
        </div>
        <div>
          <TermHint label="Prof." tip="Bônus de Proficiência somado no que você treina." />
          <strong><RollingNumber value={formatBonus(derived.proficiencyBonus)} /></strong>
        </div>
      </div>
      <div className="summary-abilities">
        {ABILITIES.map((a) => (
          <div key={a} title={ABILITY_LABEL[a]}>
            <span>{a}</span>
            <strong>{derived.scores[a].total}</strong>
            <small>{formatBonus(derived.scores[a].mod)}</small>
          </div>
        ))}
      </div>
      <h3>Pendências</h3>
      {required.length === 0 ? (
        <div className="summary-ok">
          <p className="ok-text">Tudo pronto! Sua ficha está completa.</p>
          <button type="button" className="btn btn-sm summary-cta" onClick={() => goStep('sheet')}>
            Abrir ficha completa →
          </button>
        </div>
      ) : (
        <ul className="issue-list">
          {required.slice(0, 8).map((issue, i) => (
            <li key={i}>
              <button type="button" className="link" onClick={() => goStep(issue.step)}>
                {STEPS.find((s) => s.id === issue.step)?.label}
              </button>
              <span>{issue.message}</span>
            </li>
          ))}
          {required.length > 8 && <li className="muted">e mais {required.length - 8}…</li>}
        </ul>
      )}
    </>
  )
  const nextStep = ORDER[index + 1]

  return (
    <div className="builder">
      <header className="builder-head no-print">
        <a className="back" href="#/">
          ← <span>Meus personagens</span>
        </a>
        <h1 className="sr-only">{character.name || 'Novo personagem'}</h1>
        <input type="text" className="name-input" aria-label="Nome do personagem" placeholder="Dê um nome…" maxLength={80} value={character.name} onChange={(e) => change((c) => ({ ...c, name: e.target.value }))} />
        <div className="head-actions">
          {saveFailed && <span className="save-error">Não foi possível salvar no navegador</span>}
          {character.classSlug && required.length > 0 && (
            <button type="button" className="btn btn-ghost" title="Completa só o que ainda falta, com escolhas padrão; não altera o que você já escolheu." onClick={fillMissing}>
              Preencher<span className="wide-only"> o que falta</span>
            </button>
          )}
          <button type="button" className="btn btn-ghost wide-only" onClick={onSearch}>
            <Icon name="search" size={18} />
            Consultar regras
          </button>
          <button
            type="button"
            className={`btn btn-ghost ${step === 'sheet' ? '' : 'wide-only'}`}
            onClick={() => {
              downloadCharacter(character)
              toast('Ficha exportada em JSON')
            }}
          >
            Exportar JSON
          </button>
          {step === 'sheet' && (
            <button type="button" className="btn print-btn" onClick={() => window.print()}>
              Imprimir / PDF
            </button>
          )}
        </div>
      </header>

      <nav className="steps-nav no-print" aria-label="Etapas da criação">
        <ol ref={steps} className="edge-scroll">
          {STEPS.map((s, i) => {
            const pending = pendingByStep(s.id)
            return (
              <li key={s.id}>
                <button type="button" className={step === s.id ? 'current' : ''} aria-current={step === s.id ? 'step' : undefined} onClick={() => goStep(s.id)}>
                  <span className="step-number">{i + 1}</span>
                  <span className="step-label">{s.label}</span>
                  {pending > 0 ? <span className="badge badge-warn" title={`${pending} pendência(s)`}>{pending}</span> : character.classSlug && <span className="badge badge-ok" role="img" aria-label="Completa"><Icon name="check" size={14} draw /></span>}
                </button>
              </li>
            )
          })}
          <li>
            <button type="button" className={step === 'sheet' ? 'current' : ''} aria-current={step === 'sheet' ? 'step' : undefined} onClick={() => goStep('sheet')}>
              <span className="step-number"><Icon name="star" size={14} /></span>
              <span className="step-label">Ficha</span>
            </button>
          </li>
        </ol>
        <div className="progress-wrap" aria-hidden="true">
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${Math.round((STEPS.filter((s) => pendingByStep(s.id) === 0 && character.classSlug).length / STEPS.length) * 100)}%`,
              }}
            />
          </div>
          <small className="muted">
            {STEPS.filter((s) => pendingByStep(s.id) === 0 && character.classSlug).length} de {STEPS.length} etapas completas
          </small>
        </div>
      </nav>

      <div className={`builder-body ${step === 'sheet' ? 'is-sheet' : ''}`}>
        <main>
          {step === 'sheet' ? <Sheet character={character} derived={derived} catalog={catalog} issues={issues} onGoto={goStep} onPlay={onPlay} /> : <StepView step={step} {...stepProps} />}
        </main>

        {step !== 'sheet' && (
          <aside className="summary no-print" aria-label="Resumo do personagem">
            {summary}
          </aside>
        )}
      </div>

      <footer className="builder-foot no-print">
        <button type="button" className="btn btn-ghost" disabled={index <= 0} onClick={() => goStep(ORDER[index - 1]!)}>
          ← <span>Anterior</span>
        </button>
        <span className="muted wide-only">
          Etapa {index + 1} de {ORDER.length}
        </span>
        <button type="button" className="foot-status" aria-haspopup="dialog" onClick={() => setShowSummary(true)}>
          <strong>
            CA {derived.ac.value} · PV {hp < derived.hp ? `${hp}/${derived.hp}` : derived.hp}
          </strong>
          <small className={required.length ? 'pending' : 'ok-text'}>{required.length ? `faltam ${required.length}` : 'completa'}</small>
        </button>
        {nextStep ? (
          <button type="button" className="btn" onClick={() => goStep(nextStep)}>
            {nextStep === 'sheet' ? 'Ver ficha' : STEPS[index + 1]!.label} →
          </button>
        ) : (
          <a className="btn" href="#/">
            Concluir
          </a>
        )}
      </footer>

      {showSummary && (
        <Sheetlet onClose={() => setShowSummary(false)}>{summary}</Sheetlet>
      )}
    </div>
  )
}
