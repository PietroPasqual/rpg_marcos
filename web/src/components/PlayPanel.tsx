import { useState } from 'react'
import type { Character } from '../domain/character'
import { formatBonus, type Derived, type SpellEntry } from '../domain/derive'
import { cast, castOptions, concentrationDc, currentHp, deathSave, freeCasts, heal, isDead, isStable, left, longRest, shortRest, spendHitDie, takeDamage, type CastOption, type Play } from '../domain/play'
import { TermHint } from './ui'

export type OnPlay = (next: Play, message?: string) => void

interface Props {
  character: Character
  derived: Derived
  onPlay: OnPlay
}

const roll = (sides: number) => Math.floor(Math.random() * sides) + 1
const spellName = (derived: Derived, slug: string) => derived.spells.find((s) => s.spell.slug === slug)?.spell.name ?? slug

/** Marcadores tocáveis: cheio = disponível. Tocar em um cheio gasta; em um vazio, devolve. */
function Pips({ label, total, used, onChange }: { label: string; total: number; used: number; onChange: (used: number) => void }) {
  const available = left(total, used)
  return (
    <div className="pip-row" role="group" aria-label={`${label}: ${available} de ${total} disponíveis`}>
      <span className="pip-label">{label}</span>
      <span className="pips">
        {Array.from({ length: total }, (_, i) => {
          const full = i < available
          return (
            <button key={i} type="button" className={`pip ${full ? 'is-full' : ''}`} aria-label={full ? `${label}: gastar um` : `${label}: recuperar um`} onClick={() => onChange(Math.min(total, used) + (full ? 1 : -1))}>
              <span />
            </button>
          )
        })}
      </span>
      <span className="pip-count" aria-hidden="true">
        {available}/{total}
      </span>
    </div>
  )
}

function DeathSaves({ play, max, onPlay }: { play: Play; max: number; onPlay: OnPlay }) {
  const { successes, failures } = play.death
  const save = (value: number, message: string) => onPlay(deathSave(play, max, value), message)
  if (isDead(play, max)) return <p className="play-alert is-dead">Personagem morto: três falhas contra a morte ou dano maciço. Se for revivido, registre a cura.</p>
  if (isStable(play, max)) return <p className="play-alert">Estável e inconsciente. Sem cura, recupera 1 PV depois de 1d4 horas.</p>
  return (
    <div className="play-alert">
      <p>
        <strong>Inconsciente.</strong> No início de cada turno, faça um teste contra a morte (d20, 10 ou mais é sucesso).
      </p>
      <p className="death-count">
        Sucessos <strong>{successes}/3</strong> · Falhas <strong>{failures}/3</strong>
      </p>
      <div className="play-actions">
        <button
          type="button"
          className="btn"
          onClick={() => {
            const d20 = roll(20)
            save(d20, `d20: ${d20} · ${d20 === 20 ? 'acordou com 1 PV' : d20 >= 10 ? 'sucesso' : d20 === 1 ? 'duas falhas' : 'falha'}`)
          }}
        >
          Rolar d20
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => save(10, 'Sucesso contra a morte')}>
          Sucesso
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => save(2, 'Falha contra a morte')}>
          Falha
        </button>
      </div>
    </div>
  )
}

function ShortRest({ play, derived, max, onPlay, onClose }: { play: Play; derived: Derived; max: number; onPlay: OnPlay; onClose: () => void }) {
  const [rolled, setRolled] = useState('')
  const con = derived.scores.CON.mod
  return (
    <div className="rest-panel">
      <p>Gaste dados de vida para recuperar PV. Se rolou na mesa, digite só o número do dado; vazio, o site rola.</p>
      <input type="number" inputMode="numeric" min={1} max={12} placeholder="Resultado do dado" aria-label="Resultado do dado de vida (opcional)" value={rolled} onChange={(e) => setRolled(e.target.value)} />
      <div className="play-actions">
        {derived.plan.hitDice.map((d) => {
          const remaining = left(d.count, play.hitDice[d.slug])
          return (
            <button
              key={d.slug}
              type="button"
              className="btn btn-ghost"
              disabled={remaining === 0 || currentHp(play, max) === max}
              onClick={() => {
                const value = Number(rolled) >= 1 ? Math.min(d.die, Math.floor(Number(rolled))) : roll(d.die)
                const next = spendHitDie(play, max, d.slug, value, con)
                onPlay(next, `d${d.die}: ${value} ${formatBonus(con)} · +${currentHp(next, max) - currentHp(play, max)} PV`)
                setRolled('')
              }}
            >
              Gastar 1d{d.die} {formatBonus(con)} ({remaining} de {d.count})
            </button>
          )
        })}
      </div>
      <div className="play-actions">
        <button
          type="button"
          className="btn"
          onClick={() => {
            onPlay(shortRest(play), derived.spellcasting?.pact ? 'Descanso curto: Magia de Pacto recuperada' : 'Descanso curto concluído')
            onClose()
          }}
        >
          Terminar descanso curto
        </button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Fechar
        </button>
      </div>
    </div>
  )
}

export function PlayPanel({ character, derived, onPlay }: Props) {
  const [amount, setAmount] = useState('')
  const [resting, setResting] = useState(false)
  const { play } = character
  const max = derived.hp
  const hp = currentHp(play, max)
  const value = Math.max(0, Math.floor(Number(amount)) || 0)
  const { slots = {}, pact = null } = derived.spellcasting ?? {}
  const free = derived.spells.map((s) => ({ entry: s, total: s.prepared ? freeCasts(s, derived) : 0 })).filter((f) => f.total > 0)
  const hasMagic = Object.keys(slots).length > 0 || pact !== null || free.length > 0

  const apply = (next: Play, message: string) => {
    onPlay(next, message)
    setAmount('')
  }
  const damage = () => {
    const next = takeDamage(play, max, value)
    const kept = play.concentration && next.concentration
    const lost = play.concentration && !next.concentration
    apply(next, `${value} de dano${kept ? ` · CON CD ${concentrationDc(value)} para manter ${spellName(derived, play.concentration!)}` : lost ? ' · concentração perdida' : ''}`)
  }

  return (
    <section className="play no-print" aria-label="Controle da sessão">
      <h2 id="sec-jogo">Em jogo</h2>
      <div className="play-hp">
        <div>
          <p className="hp-now" aria-live="polite">
            <strong>{hp}</strong> / {max} PV{play.tempHp > 0 && <span className="hp-temp"> +{play.tempHp} temporários</span>}
          </p>
          <div className={`hp-bar ${hp * 2 <= max ? 'is-bloodied' : ''}`} aria-hidden="true">
            <span style={{ transform: `scaleX(${max > 0 ? hp / max : 0})` }} />
          </div>
        </div>
        <form className="hp-form" onSubmit={(e) => e.preventDefault()}>
          <input type="number" inputMode="numeric" min={0} placeholder="Quanto?" aria-label="Quantidade de PV" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <button type="button" className="btn" disabled={value === 0} onClick={damage}>
            Dano
          </button>
          <button type="button" className="btn btn-heal" disabled={value === 0} onClick={() => apply(heal(play, max, value), `Cura de ${value} PV`)}>
            Cura
          </button>
          <button type="button" className="btn btn-ghost" disabled={value === 0} title="PV temporários não se somam: fica o maior valor" onClick={() => apply({ ...play, tempHp: Math.max(play.tempHp, value) }, value > play.tempHp ? `${value} PV temporários` : `Mantidos os ${play.tempHp} PV temporários (não se somam)`)}>
            Temp.
          </button>
        </form>
      </div>

      {hp === 0 && max > 0 && <DeathSaves play={play} max={max} onPlay={onPlay} />}

      {play.concentration && (
        <p className="play-concentration">
          <span>
            <TermHint label="Concentração" tip="Só uma magia por vez. Ao sofrer dano, faça um teste de Constituição para mantê-la." />: <strong>{spellName(derived, play.concentration)}</strong>
          </span>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => onPlay({ ...play, concentration: null }, 'Concentração encerrada')}>
            Encerrar
          </button>
        </p>
      )}

      {hasMagic && (
        <div className="play-slots">
          <h3>Espaços de magia</h3>
          {Object.entries(slots).map(([level, total]) => (
            <Pips key={level} label={`Nível ${level}`} total={total} used={play.slots[level] ?? 0} onChange={(used) => onPlay({ ...play, slots: { ...play.slots, [level]: used } })} />
          ))}
          {pact && <Pips label={`Pacto (nível ${pact.level})`} total={pact.count} used={play.pact} onChange={(used) => onPlay({ ...play, pact: used })} />}
          {free.map(({ entry: { spell }, total }) => (
            <Pips key={spell.slug} label={`${spell.name} (sem espaço)`} total={total} used={play.free[spell.slug] ?? 0} onChange={(used) => onPlay({ ...play, free: { ...play.free, [spell.slug]: used } })} />
          ))}
          <p className="hint">Toque em um marcador para gastar ou recuperar, ou use “Conjurar” na lista de magias.</p>
        </div>
      )}

      {resting && hp > 0 ? (
        <ShortRest play={play} derived={derived} max={max} onPlay={onPlay} onClose={() => setResting(false)} />
      ) : (
        <div className="play-actions">
          <button type="button" className="btn btn-ghost" disabled={hp === 0} onClick={() => setResting(true)}>
            Descanso curto
          </button>
          <button type="button" className="btn btn-ghost" disabled={hp === 0} onClick={() => onPlay(longRest(), 'Descanso longo: PV, dados de vida e magias recuperados')}>
            Descanso longo
          </button>
          {hp === 0 && <small className="muted">É preciso ter ao menos 1 PV para descansar.</small>}
        </div>
      )}
    </section>
  )
}

const OPTION_LABEL = (o: CastOption): string =>
  o.kind === 'slot' ? `Nível ${o.level}` : o.kind === 'pact' ? `Pacto (nível ${o.level})` : o.kind === 'free' ? 'Sem gastar espaço' : o.kind === 'ritual' ? 'Ritual (+10 min)' : 'Truque'

/** Botão de conjurar de uma magia: com um só jeito possível vai direto; com vários, pergunta qual espaço usar. */
export function CastButton({ entry, character, derived, onPlay }: Props & { entry: SpellEntry }) {
  const [choosing, setChoosing] = useState(false)
  const { play } = character
  const options = castOptions(entry, play, derived)
  const { spell } = entry
  if (spell.level === 0 && options.length === 0) return null
  if (options.length === 0) {
    // Fora do preparo não há o que gastar; preparada sem opções quer dizer que os espaços acabaram.
    return entry.prepared ? <small className="cast muted no-print">Sem espaços</small> : null
  }

  const run = (option: CastOption) => {
    const replaced = spell.concentration && play.concentration && play.concentration !== spell.slug ? ` · encerrou ${spellName(derived, play.concentration)}` : ''
    onPlay(cast(play, entry, option), `${spell.name} conjurada${option.kind === 'cantrip' ? '' : ` · ${OPTION_LABEL(option).toLowerCase()}`}${replaced}`)
    setChoosing(false)
  }

  return (
    <div className="cast no-print">
      <button type="button" className="btn btn-sm btn-ghost" aria-label={`Conjurar ${spell.name}`} aria-expanded={options.length > 1 ? choosing : undefined} onClick={() => (options.length === 1 ? run(options[0]!) : setChoosing(!choosing))}>
        {choosing ? 'Cancelar' : 'Conjurar'}
      </button>
      {choosing && options.length > 1 && (
        <div className="cast-options" role="group" aria-label={`Como conjurar ${spell.name}`}>
          {options.map((o) => (
            <button key={OPTION_LABEL(o)} type="button" className="btn btn-sm" onClick={() => run(o)}>
              {OPTION_LABEL(o)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
