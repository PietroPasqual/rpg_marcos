// Recursos com usos contados na sessão (Fúria, pontos de Foco, Canalizar Divindade...): quantos são e quando voltam.
// Os totais saem da tabela de classe do SRD; o que ela não traz (usos únicos, modificadores) está listado aqui.

import type { Ability } from '../api/types'
import type { Character } from './character'
import type { Plan } from './plan'

export interface Tracker {
  id: string
  label: string
  total: number
  /** Quanto volta no descanso curto; no longo volta tudo. */
  short: 'all' | number
  /** Reserva grande (pontos): campo numérico em vez de marcadores. */
  pool: boolean
  /** Lembrete curto de uso, quando ajuda na mesa. */
  hint: string | null
}

type Ctx = { character: Character; plan: Plan; mods: Record<Ability, number>; pb: number }
type Extra = Partial<Pick<Tracker, 'short' | 'pool' | 'hint'>>

/** Usos únicos por descanso longo: [classe ou subclasse, nível, característica]. */
const ONCE: [owner: string, level: number, label: string][] = [
  ['barbarian', 15, 'Persistent Rage'],
  ['path-of-the-berserker', 14, 'Intimidating Presence'],
  ['cleric', 10, 'Divine Intervention'],
  ['druid', 5, 'Wild Resurgence'],
  ['druid', 20, 'Archdruid'],
  ['circle-of-the-land', 6, 'Natural Recovery'],
  ['monk', 2, 'Uncanny Metabolism'],
  ['paladin', 2, "Paladin's Smite"],
  ['paladin', 5, 'Faithful Steed'],
  ['oath-of-devotion', 20, 'Holy Nimbus'],
  ['sorcerer', 5, 'Sorcerous Restoration'],
  ['draconic-sorcery', 14, 'Dragon Wings'],
  ['draconic-sorcery', 19, 'Dragon Companion'],
  ['warlock', 2, 'Magic Cunning'],
  ['warlock', 9, 'Contact Patron'],
  ['fiend-patron', 14, 'Hurl Through Hell'],
  ['wizard', 1, 'Arcane Recovery'],
]

const HINTS: Record<string, string> = {
  'Persistent Rage': 'Ao rolar Iniciativa, recupera todas as Fúrias.',
  'Wild Resurgence': 'Troca um uso de Wild Shape por um espaço de nível 1.',
  Archdruid: 'Converte usos de Wild Shape em um espaço de magia.',
  'Uncanny Metabolism': 'Ao rolar Iniciativa, recupera todos os Focus Points.',
  "Paladin's Smite": 'Divine Smite sem gastar espaço.',
  'Faithful Steed': 'Find Steed sem gastar espaço.',
  'Dragon Companion': 'Summon Dragon sem gastar espaço.',
  'Magic Cunning': 'Recupera espaços de pacto: devolva nos marcadores de magia.',
  'Contact Patron': 'Contact Other Plane sem gastar espaço.',
}

export function buildTrackers({ character, plan, mods, pb }: Ctx): Tracker[] {
  const out: Tracker[] = []
  const add = (id: string, label: string, total: number, extra: Extra = {}) => {
    if (total > 0) out.push({ id, label, total, short: 0, pool: false, hint: null, ...extra })
  }
  const atLeastOnce = (ability: Ability) => Math.max(1, mods[ability])
  const multi = plan.classes.length > 1

  for (const c of plan.classes) {
    const column = (key: string) => Number(c.row?.class_specific_columns[key]) || 0
    const { level } = c
    switch (c.slug) {
      case 'barbarian':
        add('rage', 'Rage', column('rages'), { short: 1 })
        break
      case 'bard':
        add('bardic-inspiration', 'Bardic Inspiration', atLeastOnce('CHA'), { short: level >= 5 ? 'all' : 0, hint: `Dado: ${String(c.row?.class_specific_columns.bardic_die ?? 'd6').toLowerCase()}` })
        break
      case 'cleric':
      case 'paladin':
        // Cada classe tem seus próprios usos de Channel Divinity.
        if (c.slug === 'paladin') add('lay-on-hands', 'Lay On Hands', 5 * level, { pool: true, hint: 'Gaste 5 para remover a condição Poisoned.' })
        add(`channel-divinity-${c.slug}`, multi ? `Channel Divinity (${c.cls.name})` : 'Channel Divinity', column('channel_divinity'), { short: 1 })
        break
      case 'druid':
        add('wild-shape', 'Wild Shape', column('wild_shape'), { short: 1 })
        break
      case 'fighter':
        add('second-wind', 'Second Wind', column('second_wind'), { short: 1, hint: `Cura 1d10 + ${level}` })
        if (level >= 2) add('action-surge', 'Action Surge', level >= 17 ? 2 : 1, { short: 'all' })
        if (level >= 9) add('indomitable', 'Indomitable', level >= 17 ? 3 : level >= 13 ? 2 : 1)
        break
      case 'monk':
        add('focus-points', 'Focus Points (Ki)', column('focus_points'), { short: 'all', pool: true })
        break
      case 'ranger':
        if (level >= 10) add('tireless', 'Tireless', atLeastOnce('WIS'), { hint: `PV temporários: 1d8 ${mods.WIS < 0 ? '−' : '+'} ${Math.abs(mods.WIS)} (mínimo 1)` })
        if (level >= 14) add('natures-veil', "Nature's Veil", atLeastOnce('WIS'))
        break
      case 'rogue':
        if (level >= 20) add('stroke-of-luck', 'Stroke of Luck', 1, { short: 'all' })
        break
      case 'sorcerer':
        add('sorcery-points', 'Sorcery Points', column('sorcery_points'), { pool: true })
        add('innate-sorcery', 'Innate Sorcery', 2)
        break
      case 'wizard':
        if (level >= 20) add('signature-spells', 'Signature Spells', 2, { short: 'all', hint: 'Uma vez cada, no nível 3, sem gastar espaço.' })
        break
    }
    const sub = c.subclass?.slug
    if (sub === 'warrior-of-the-open-hand' && level >= 6) add('wholeness-of-body', 'Wholeness of Body', atLeastOnce('WIS'))
    if (sub === 'fiend-patron' && level >= 6) add('dark-ones-luck', "Dark One's Own Luck", atLeastOnce('CHA'))
    for (const [owner, from, label] of ONCE) {
      if (level < from || (owner !== c.slug && owner !== sub)) continue
      const id = label.toLowerCase().replace(/[^a-z]+/g, '-')
      if (label === 'Natural Recovery') {
        add(`${id}-spell`, 'Natural Recovery (magia do Círculo)', 1)
        add(`${id}-slots`, 'Natural Recovery (espaços)', 1, { hint: recovery(level) })
      } else add(id, label, 1, { hint: label === 'Arcane Recovery' ? recovery(level) : label === 'Sorcerous Restoration' ? `No descanso curto, recupera até ${Math.floor(level / 2)} Sorcery Points.` : (HINTS[label] ?? null) })
    }
  }

  const species = plan.species?.slug
  if (species === 'dragonborn') {
    add('breath-weapon', 'Breath Weapon', pb)
    if (plan.level >= 5) add('draconic-flight', 'Draconic Flight', 1)
  }
  if (species === 'dwarf') add('stonecunning', 'Stonecunning', pb)
  if (species === 'goliath') {
    if (character.speciesChoice.lineage) add('giant-ancestry', 'Giant Ancestry', pb)
    if (plan.level >= 5) add('large-form', 'Large Form', 1)
  }
  if (species === 'orc') {
    add('adrenaline-rush', 'Adrenaline Rush', pb, { short: 'all' })
    add('relentless-endurance', 'Relentless Endurance', 1, { hint: 'Ao cair a 0 PV sem morrer na hora, fique com 1 PV.' })
  }
  if (Object.values(character.feats).some((p) => p.slug === 'boon-of-fate')) add('boon-of-fate', 'Boon of Fate', 1, { short: 'all', hint: 'Também volta ao rolar Iniciativa.' })
  return out
}

const recovery = (level: number): string => `No descanso curto, recupera espaços que somem até nível ${Math.ceil(level / 2)} (nenhum acima do 5º): devolva nos marcadores.`
