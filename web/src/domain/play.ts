// Controle da sessão: PV atuais, espaços de magia, dados de vida, testes contra a morte e concentração.
// Guarda só o que foi gasto; os máximos vêm sempre da ficha, então subir de nível não exige corrigir nada aqui.

import type { Derived, SpellEntry } from './derive'
import type { Tracker } from './trackers'

export interface Play {
  /** PV perdidos (atuais = máximo − perdidos). */
  damage: number
  tempHp: number
  /** Espaços gastos por nível de magia. */
  slots: Record<string, number>
  pact: number
  /** Dados de vida gastos por classe. */
  hitDice: Record<string, number>
  /** Conjurações sem espaço já usadas (Magic Initiate, espécie, Arcana Mística...) por magia. */
  free: Record<string, number>
  /** Usos gastos dos demais recursos (Fúria, pontos de Foco...), por identificador. */
  uses: Record<string, number>
  death: { successes: number; failures: number }
  concentration: string | null
}

export const newPlay = (): Play => ({ damage: 0, tempHp: 0, slots: {}, pact: 0, hitDice: {}, free: {}, uses: {}, death: { successes: 0, failures: 0 }, concentration: null })

const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0)
const counts = (value: unknown): Record<string, number> =>
  value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, count(v)])) : {}

/** Aceita fichas antigas (sem este bloco) e arquivos editados à mão. */
export function normalizePlay(raw: unknown): Play {
  if (!raw || typeof raw !== 'object') return newPlay()
  const data = raw as Partial<Play>
  return {
    damage: count(data.damage),
    tempHp: count(data.tempHp),
    slots: counts(data.slots),
    pact: count(data.pact),
    hitDice: counts(data.hitDice),
    free: counts(data.free),
    uses: counts(data.uses),
    death: { successes: Math.min(3, count(data.death?.successes)), failures: Math.min(3, count(data.death?.failures)) },
    concentration: typeof data.concentration === 'string' ? data.concentration : null,
  }
}

const NO_DEATH = { successes: 0, failures: 0 }

export const currentHp = (play: Play, max: number): number => Math.max(0, max - play.damage)
export const isDead = (play: Play, max: number): boolean => currentHp(play, max) === 0 && play.death.failures >= 3
export const isStable = (play: Play, max: number): boolean => currentHp(play, max) === 0 && !isDead(play, max) && play.death.successes >= 3

/** Dano: consome PV temporários primeiro; em 0 PV vira falha contra a morte; dano maciço mata. */
export function takeDamage(play: Play, max: number, amount: number): Play {
  const hp = currentHp(play, max)
  const tempHp = Math.max(0, play.tempHp - amount)
  const rest = Math.max(0, amount - play.tempHp)
  if (rest === 0) return { ...play, tempHp }
  if (hp === 0) {
    const failures = rest >= max ? 3 : Math.min(3, play.death.failures + 1)
    // Quem estava estável deixa de estar e recomeça a contagem.
    return { ...play, tempHp, death: { successes: play.death.successes >= 3 ? 0 : play.death.successes, failures } }
  }
  if (rest < hp) return { ...play, tempHp, damage: max - hp + rest }
  return { ...play, tempHp, damage: max, concentration: null, death: { successes: 0, failures: rest - hp >= max ? 3 : 0 } }
}

export function heal(play: Play, max: number, amount: number): Play {
  if (amount <= 0) return play
  return { ...play, damage: Math.max(0, max - currentHp(play, max) - amount), death: NO_DEATH }
}

/** CD do teste de Constituição para manter a concentração depois de sofrer dano. */
export const concentrationDc = (amount: number): number => Math.min(30, Math.max(10, Math.floor(amount / 2)))

/** Teste contra a morte com o resultado do d20. */
export function deathSave(play: Play, max: number, roll: number): Play {
  if (roll >= 20) return heal(play, max, 1)
  const { successes, failures } = play.death
  if (roll >= 10) return { ...play, death: successes >= 2 ? { successes: 3, failures: 0 } : { successes: successes + 1, failures } }
  return { ...play, death: { successes, failures: Math.min(3, failures + (roll <= 1 ? 2 : 1)) } }
}

/** Gasta um dado de vida no descanso curto: resultado do dado + Constituição, no mínimo 1 PV. */
export function spendHitDie(play: Play, max: number, slug: string, roll: number, conMod: number): Play {
  return { ...heal(play, max, Math.max(1, roll + conMod)), hitDice: { ...play.hitDice, [slug]: (play.hitDice[slug] ?? 0) + 1 } }
}

/** Descanso curto: devolve a Magia de Pacto e o que cada recurso recupera nele (tudo, um uso ou nada). */
export function shortRest(play: Play, trackers: Tracker[]): Play {
  const uses = { ...play.uses }
  for (const t of trackers) {
    const used = Math.min(t.total, uses[t.id] ?? 0)
    if (used > 0) uses[t.id] = t.short === 'all' ? 0 : Math.max(0, used - t.short)
  }
  return { ...play, pact: 0, uses }
}
export const longRest = (): Play => newPlay()

export const left = (total: number, used: number | undefined): number => Math.max(0, total - (used ?? 0))

/** Quantas vezes por descanso longo a magia sai sem gastar espaço. */
export function freeCasts(entry: SpellEntry, derived: Derived): number {
  if (entry.spell.level === 0) return 0
  let total = 0
  for (const source of entry.sources) {
    if (source === 'Magic Initiate' || source === 'Arcana Mística') total += 1
    else if (source.startsWith('Espécie')) total += entry.spell.slug === 'speak-with-animals' ? derived.proficiencyBonus : 1
    else if (source.includes('Favored Enemy')) total += Number(derived.plan.classes.find((c) => c.slug === 'ranger')?.row?.class_specific_columns?.favored_enemy) || 0
  }
  return total
}

export type CastOption = { kind: 'free' | 'ritual' | 'cantrip' } | { kind: 'slot' | 'pact'; level: number }

/** Maneiras de conjurar a magia agora, da mais barata para a mais cara. */
export function castOptions(entry: SpellEntry, play: Play, derived: Derived): CastOption[] {
  const { spell } = entry
  const onlyFree = entry.sources.every((s) => s === 'Arcana Mística')
  // Truques não gastam nada: só interessa marcar os que pedem concentração.
  if (spell.level === 0) return spell.concentration ? [{ kind: 'cantrip' }] : []
  const options: CastOption[] = []
  if (entry.prepared) {
    if (left(freeCasts(entry, derived), play.free[spell.slug]) > 0) options.push({ kind: 'free' })
    const { slots = {}, pact = null } = derived.spellcasting ?? {}
    if (!onlyFree) {
      if (pact && pact.level >= spell.level && left(pact.count, play.pact) > 0) options.push({ kind: 'pact', level: pact.level })
      for (const [level, total] of Object.entries(slots)) {
        if (Number(level) >= spell.level && left(total, play.slots[level]) > 0) options.push({ kind: 'slot', level: Number(level) })
      }
    }
  }
  // Magias do grimório não preparadas ainda saem como ritual (Ritual Adept, do Mago).
  if (spell.ritual && !onlyFree) options.push({ kind: 'ritual' })
  return options
}

export function cast(play: Play, entry: SpellEntry, option: CastOption): Play {
  const { slug, concentration } = entry.spell
  const next = concentration ? { ...play, concentration: slug } : play
  if (option.kind === 'slot') return { ...next, slots: { ...play.slots, [option.level]: (play.slots[option.level] ?? 0) + 1 } }
  if (option.kind === 'pact') return { ...next, pact: play.pact + 1 }
  if (option.kind === 'free') return { ...next, free: { ...play.free, [slug]: (play.free[slug] ?? 0) + 1 } }
  return next
}
