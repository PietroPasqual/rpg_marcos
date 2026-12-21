import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Catalog } from '../api/types'
import { autofill } from '../domain/autofill'
import type { Character } from '../domain/character'
import { derive, formatBonus } from '../domain/derive'
import { describeClasses } from '../domain/multiclass'
import { prune } from '../domain/prune'
import { ABILITIES, ABILITY_LABEL } from '../domain/srd'
import { STEPS, requiredIssues, validate, type StepId } from '../domain/validation'
import { AnimatedNumber } from '../hooks/useAnimatedNumber'
import { downloadCharacter, loadCharacters, saveCharacter } from '../state/store'
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, DownloadIcon, PrinterIcon, SearchIcon, SparklesIcon } from './Icons'
import { Sheet } from './Sheet'
import { AbilitiesStep } from './steps/AbilitiesStep'
import { ChoicesStep } from './steps/ChoicesStep'
import { ClassStep } from './steps/ClassStep'
import { DetailsStep } from './steps/DetailsStep'
import { EquipmentStep } from './steps/EquipmentStep'
import { OriginStep } from './steps/OriginStep'
import { SpellsStep } from './steps/SpellsStep'
import type { StepProps } from './steps/types'
import { useToast } from './Toast'
import { Notice, TermHint } from './ui'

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

const ORDER: BuilderStep[] = [...STEPS.map((s) => s.id), 'sheet']

export function Builder({
  catalog,
  id,
  step,
  go,
  onOpenSearch,
}: {
  catalog: Catalog
  id: string
  step: BuilderStep
  go: (path: string) => void
  onOpenSearch?: () => void
}) {
  const [character, setCharacter] = useState<Character | null>(() => loadCharacters().find((c) => c.id === id) ?? null)
  const [saveFailed, setSaveFailed] = useState(false)
  const { notify } = useToast()

  const change = useCallback(
    (mutate: (c: Character) => Character) => setCharacter((prev) => (prev ? { ...prune(mutate(prev), catalog), updatedAt: new Date().toISOString() } : prev)),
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

  const goStep = (next: BuilderStep) => go(`/c/${id}/${next}`)
  const index = ORDER.indexOf(step)
  const required = requiredIssues(issues)
  const pendingByStep = (s: StepId) => required.filter((i) => i.step === s).length
  const completedSteps = STEPS.filter((s) => pendingByStep(s.id) === 0 && character.classSlug).length
  const stepProps: StepProps = { character, derived, catalog, change }

  return (
    <div className="builder">
      <header className="builder-head no-print">
        <a className="back" href="#/">
          <ChevronLeftIcon size={15} />
          <span>Meus personagens</span>
        </a>
        <h1>{character.name || 'Novo personagem'}</h1>
        <div className="head-actions">
          {saveFailed && <span className="save-error">Não foi possível salvar no navegador</span>}
          {onOpenSearch && (
            <button type="button" className="btn btn-ghost" title="Consultar magias, talentos e regras sem sair da ficha (Ctrl+K)" onClick={onOpenSearch}>
              <SearchIcon size={15} />
              <span>Consultar regra</span>
            </button>
          )}
          {character.classSlug && (
            <button
              type="button"
              className="btn btn-ghost"
              title="Completa só o que ainda falta, com escolhas padrão; não altera o que você já escolheu."
              onClick={() => {
                change((c) => autofill(c, catalog))
                notify('Pendências preenchidas com escolhas padrão.', 'success')
              }}
            >
              <SparklesIcon size={15} />
              <span>Preencher o que falta</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              downloadCharacter(character)
              notify('Ficha exportada em JSON.', 'info')
            }}
          >
            <DownloadIcon size={15} />
            <span>Exportar JSON</span>
          </button>
          {step === 'sheet' && (
            <button type="button" className="btn" onClick={() => window.print()}>
              <PrinterIcon size={15} />
              <span>Imprimir / PDF</span>
            </button>
          )}
        </div>
      </header>

      <nav className="steps-nav no-print" aria-label="Etapas da criação">
        <ol>
          {STEPS.map((s, i) => {
            const pending = pendingByStep(s.id)
            return (
              <li key={s.id}>
                <button type="button" className={step === s.id ? 'current' : ''} aria-current={step === s.id ? 'step' : undefined} onClick={() => goStep(s.id)}>
                  <span className="step-number">{i + 1}</span>
                  <span className="step-label">{s.label}</span>
                  {pending > 0 ? (
                    <span className="badge badge-warn" title={`${pending} pendência(s)`}>
                      {pending}
                    </span>
                  ) : (
                    character.classSlug && (
                      <span className="badge badge-ok" aria-label="Completa">
                        <CheckIcon size={11} />
                      </span>
                    )
                  )}
                </button>
              </li>
            )
          })}
          <li>
            <button type="button" className={step === 'sheet' ? 'current' : ''} aria-current={step === 'sheet' ? 'step' : undefined} onClick={() => goStep('sheet')}>
              <span className="step-number">★</span>
              <span className="step-label">Ficha</span>
            </button>
          </li>
        </ol>
        <div className="progress-wrap" aria-hidden="true">
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${Math.round((completedSteps / STEPS.length) * 100)}%`,
              }}
            />
          </div>
          <small className="muted tabular-nums">
            {completedSteps} de {STEPS.length} etapas completas
          </small>
        </div>
      </nav>

      <div className={`builder-body ${step === 'sheet' ? 'is-sheet' : ''}`}>
        <main key={step} className="step-stage">
          {step === 'sheet' ? <Sheet character={character} derived={derived} catalog={catalog} issues={issues} onGoto={goStep} /> : <StepView step={step} {...stepProps} />}
        </main>

        {step !== 'sheet' && (
          <aside className="summary no-print" aria-label="Resumo do personagem">
            <h2>{character.name || 'Resumo'}</h2>
            <p className="muted">
              {describeClasses(character, catalog.classes)}
              {derived.plan.species ? ` · ${derived.plan.species.name}` : ''}
            </p>
            <div className="summary-stats">
              <div>
                <TermHint label="CA" tip="Classe de Armadura: quanto maior, mais difícil acertar você." />
                <strong className="tabular-nums">
                  <AnimatedNumber value={derived.ac.value} />
                </strong>
              </div>
              <div>
                <TermHint label="PV" tip="Pontos de Vida máximos do personagem." />
                <strong className="tabular-nums">
                  <AnimatedNumber value={derived.hp} />
                </strong>
              </div>
              <div>
                <TermHint label="Vel." tip="Deslocamento base por turno (em pés)." />
                <strong className="tabular-nums">
                  <AnimatedNumber value={derived.speed} />
                </strong>
              </div>
              <div>
                <TermHint label="Prof." tip="Bônus de Proficiência somado no que você treina." />
                <strong className="tabular-nums">
                  <AnimatedNumber value={derived.proficiencyBonus} format={formatBonus} />
                </strong>
              </div>
            </div>
            <div className="summary-abilities">
              {ABILITIES.map((a) => (
                <div key={a} title={ABILITY_LABEL[a]}>
                  <span>{a}</span>
                  <strong className="tabular-nums">
                    <AnimatedNumber value={derived.scores[a].total} />
                  </strong>
                  <small className="tabular-nums">
                    <AnimatedNumber value={derived.scores[a].mod} format={formatBonus} />
                  </small>
                </div>
              ))}
            </div>
            <h3>Pendências</h3>
            {required.length === 0 ? (
              <div className="summary-ok summary-ok-ready">
                <p className="ok-text">Tudo pronto! Sua ficha está completa.</p>
                <button type="button" className="btn btn-sm summary-cta" onClick={() => goStep('sheet')}>
                  <span>Abrir ficha completa</span>
                  <ChevronRightIcon size={14} />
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
          </aside>
        )}
      </div>

      <footer className="builder-foot no-print">
        <button type="button" className="btn btn-ghost" disabled={index <= 0} onClick={() => goStep(ORDER[index - 1]!)}>
          <ChevronLeftIcon size={15} />
          <span>Anterior</span>
        </button>
        <span className="muted tabular-nums">
          {index + 1} de {ORDER.length}
        </span>
        <button type="button" className="btn" disabled={index >= ORDER.length - 1} onClick={() => goStep(ORDER[index + 1]!)}>
          <span>{ORDER[index + 1] === 'sheet' ? 'Ver ficha' : 'Próximo'}</span>
          <ChevronRightIcon size={15} />
        </button>
      </footer>
    </div>
  )
}
