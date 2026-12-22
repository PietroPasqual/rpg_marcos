import { describe, expect, it } from 'vitest'
import { autofill } from './autofill'
import { newCharacter, normalizeCharacter } from './character'
import { derive } from './derive'
import { newPlay, shortRest } from './play'
import type { Tracker } from './trackers'
import { catalog } from '../test/builders'

const sheet = (classSlug: string, level: number, speciesSlug?: string) => derive(autofill({ ...newCharacter(), level, ...(speciesSlug ? { speciesSlug } : {}) }, catalog, { classSlug }), catalog)
const totals = (classSlug: string, level: number, speciesSlug?: string) => Object.fromEntries(sheet(classSlug, level, speciesSlug).trackers.map((t) => [t.id, t.total]))

describe('recursos por classe', () => {
  it('totais seguem a tabela do SRD conforme o nível', () => {
    expect([1, 3, 6, 12, 17].map((l) => totals('barbarian', l).rage)).toEqual([2, 3, 4, 5, 6])
    expect([1, 2, 6, 18].map((l) => totals('cleric', l)['channel-divinity-cleric'])).toEqual([undefined, 2, 3, 4])
    expect([1, 2, 6, 17].map((l) => totals('druid', l)['wild-shape'])).toEqual([undefined, 2, 3, 4])
    expect([1, 2, 20].map((l) => totals('monk', l)['focus-points'])).toEqual([undefined, 2, 20])
    expect([1, 2, 9].map((l) => totals('sorcerer', l)['sorcery-points'])).toEqual([undefined, 2, 9])
    expect(totals('paladin', 11)).toMatchObject({ 'lay-on-hands': 55, 'channel-divinity-paladin': 3, 'paladin-s-smite': 1, 'faithful-steed': 1 })
    expect(totals('fighter', 17)).toMatchObject({ 'second-wind': 4, 'action-surge': 2, indomitable: 3 })
    expect(totals('fighter', 1)).not.toHaveProperty('action-surge')
  })

  it('usos por modificador nunca ficam abaixo de um', () => {
    const bard = sheet('bard', 1)
    expect(bard.trackers.find((t) => t.id === 'bardic-inspiration')!.total).toBe(Math.max(1, bard.scores.CHA.mod))
  })

  it('traços de espécie: Orc e Draconato', () => {
    expect(totals('fighter', 5, 'orc')).toMatchObject({ 'adrenaline-rush': 3, 'relentless-endurance': 1 })
    expect(totals('fighter', 4, 'dragonborn')).toMatchObject({ 'breath-weapon': 2 })
    expect(totals('fighter', 5, 'dragonborn')).toMatchObject({ 'breath-weapon': 3, 'draconic-flight': 1 })
  })

  it('identificadores não se repetem e a característica existe no catálogo, em qualquer classe e nível', () => {
    for (const cls of catalog.classes) {
      for (const level of [1, 2, 5, 10, 14, 20]) {
        const d = sheet(cls.slug, level)
        expect(new Set(d.trackers.map((t) => t.id)).size).toBe(d.trackers.length)
        for (const t of d.trackers) {
          const name = t.label.replace(/ \(.*/, '').toLowerCase()
          if (['focus points', 'sorcery points'].includes(name)) continue
          expect(d.features.some((f) => f.name.toLowerCase().startsWith(name)), `${cls.slug} ${level}: ${t.label}`).toBe(true)
        }
      }
    }
  })
})

describe('descanso curto', () => {
  const used = (list: Tracker[]) => ({ ...newPlay(), uses: Object.fromEntries(list.map((t) => [t.id, t.total])) })

  it('Bárbaro recupera uma Fúria; Monge, todos os pontos; Feiticeiro, nenhum', () => {
    for (const [cls, id, left] of [['barbarian', 'rage', 2], ['monk', 'focus-points', 0], ['sorcerer', 'sorcery-points', 5]] as const) {
      const { trackers } = sheet(cls, 5)
      expect(shortRest(used(trackers), trackers).uses[id], cls).toBe(left)
    }
  })

  it('Inspiração de Bardo só volta no descanso curto a partir do nível 5', () => {
    for (const [level, back] of [[4, false], [5, true]] as const) {
      const { trackers } = sheet('bard', level)
      expect(shortRest(used(trackers), trackers).uses['bardic-inspiration'] === 0).toBe(back)
      const lines = sheet('bard', level).resources.filter((r) => r.label.startsWith('Bardic Inspiration'))
      expect(lines).toHaveLength(1)
      expect(lines[0]!.value.includes('curto')).toBe(back)
    }
  })
})

it('fichas salvas antes dos recursos continuam abrindo', () => {
  const { uses: _uses, ...play } = newPlay()
  expect(normalizeCharacter({ ...newCharacter(), play })?.play).toEqual(newPlay())
})
