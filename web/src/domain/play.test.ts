import { describe, expect, it } from 'vitest'
import { autofill } from './autofill'
import { newCharacter, normalizeCharacter } from './character'
import { derive } from './derive'
import { cast, castOptions, concentrationDc, currentHp, deathSave, freeCasts, heal, isDead, isStable, longRest, newPlay, normalizePlay, shortRest, spendHitDie, takeDamage } from './play'
import { catalog, completeWizard } from '../test/builders'

const MAX = 12

describe('pontos de vida na sessão', () => {
  it('dano consome os PV temporários antes (exemplo do SRD: 5 temporários, 7 de dano)', () => {
    const p = takeDamage({ ...newPlay(), tempHp: 5 }, MAX, 7)
    expect([p.tempHp, currentHp(p, MAX)]).toEqual([0, 10])
    expect(takeDamage({ ...newPlay(), tempHp: 5 }, MAX, 3)).toMatchObject({ tempHp: 2, damage: 0 })
  })

  it('cura não passa do máximo e tira de 0 PV zerando os testes contra a morte', () => {
    expect(currentHp(heal(takeDamage(newPlay(), 20, 6), 20, 8), 20)).toBe(20)
    const down = { ...newPlay(), damage: MAX, death: { successes: 1, failures: 2 } }
    expect(heal(down, MAX, 3)).toMatchObject({ damage: 9, death: { successes: 0, failures: 0 } })
  })

  it('dano maciço mata (exemplo do SRD: máximo 12, 6 atuais, 18 de dano) e 17 não', () => {
    const half = takeDamage(newPlay(), MAX, 6)
    expect(isDead(takeDamage(half, MAX, 18), MAX)).toBe(true)
    expect(isDead(takeDamage(half, MAX, 17), MAX)).toBe(false)
  })

  it('cair a 0 PV encerra a concentração; dano em 0 PV é uma falha e tira a estabilidade', () => {
    const down = takeDamage({ ...newPlay(), concentration: 'bless' }, MAX, 12)
    expect(down).toMatchObject({ concentration: null, death: { successes: 0, failures: 0 } })
    expect(takeDamage(down, MAX, 1).death.failures).toBe(1)
    expect(takeDamage(down, MAX, 12).death.failures).toBe(3)
    expect(takeDamage({ ...down, death: { successes: 3, failures: 0 } }, MAX, 1).death).toEqual({ successes: 0, failures: 1 })
  })

  it('testes contra a morte: 1 vale duas falhas, 20 devolve 1 PV, três sucessos estabilizam', () => {
    const down = takeDamage(newPlay(), MAX, 12)
    expect(deathSave(down, MAX, 1).death.failures).toBe(2)
    expect(deathSave(down, MAX, 9).death.failures).toBe(1)
    expect(currentHp(deathSave(down, MAX, 20), MAX)).toBe(1)
    const stable = [10, 15, 19].reduce((p, roll) => deathSave(p, MAX, roll), deathSave(down, MAX, 2))
    expect(isStable(stable, MAX)).toBe(true)
    expect(stable.death.failures).toBe(0)
  })

  it('CD de concentração: metade do dano, entre 10 e 30', () => {
    expect([5, 21, 27, 90].map(concentrationDc)).toEqual([10, 10, 13, 30])
  })

  it('perder PV máximos não deixa os atuais negativos nem trava a cura', () => {
    const p = { ...newPlay(), damage: 30 }
    expect(currentHp(p, MAX)).toBe(0)
    expect(currentHp(heal(p, MAX, 2), MAX)).toBe(2)
  })
})

describe('descansos', () => {
  const tired = { ...newPlay(), damage: 10, tempHp: 4, slots: { 1: 2 }, pact: 1, free: { bless: 1 }, concentration: 'bless' }

  it('dado de vida cura o resultado + CON, no mínimo 1', () => {
    const p = spendHitDie(tired, MAX, 'wizard', 1, -3)
    expect(currentHp(p, MAX)).toBe(3)
    expect(p.hitDice).toEqual({ wizard: 1 })
  })

  it('curto devolve só a Magia de Pacto; longo devolve tudo', () => {
    expect(shortRest(tired, [])).toEqual({ ...tired, pact: 0 })
    expect(longRest()).toEqual(newPlay())
  })
})

describe('conjuração', () => {
  const wizard = completeWizard(3)
  const derived = derive(wizard, catalog)
  const prepared = derived.spells.find((s) => s.prepared && s.spell.level === 1 && s.sources.includes('Preparada') && !s.sources.includes('Magic Initiate'))!

  it('oferece os espaços do nível da magia para cima e para de oferecer os esgotados', () => {
    const slots = (play = newPlay()) => castOptions(prepared, play, derived).filter((o) => o.kind === 'slot')
    expect(slots()).toEqual([{ kind: 'slot', level: 1 }, { kind: 'slot', level: 2 }])
    expect(slots({ ...newPlay(), slots: { 1: 4 } })).toEqual([{ kind: 'slot', level: 2 }])
  })

  it('gasta o espaço e marca a concentração, trocando a anterior', () => {
    const entry = { ...prepared, spell: { ...prepared.spell, concentration: true } }
    const p = cast({ ...newPlay(), concentration: 'outra' }, entry, { kind: 'slot', level: 2 })
    expect(p).toMatchObject({ slots: { 2: 1 }, concentration: entry.spell.slug })
  })

  it('magia do grimório não preparada só sai como ritual', () => {
    const book = { ...prepared, prepared: false, sources: ['Grimório'] }
    expect(castOptions({ ...book, spell: { ...book.spell, ritual: true } }, newPlay(), derived)).toEqual([{ kind: 'ritual' }])
    expect(castOptions({ ...book, spell: { ...book.spell, ritual: false } }, newPlay(), derived)).toEqual([])
  })

  it('Magic Initiate: uma vez sem espaço por descanso longo, depois com espaço', () => {
    const entry = derived.spells.find((s) => s.sources.includes('Magic Initiate') && s.spell.level === 1)!
    expect(freeCasts(entry, derived)).toBe(1)
    const used = cast(newPlay(), entry, castOptions(entry, newPlay(), derived)[0]!)
    expect(used.slots).toEqual({})
    expect(castOptions(entry, used, derived).some((o) => o.kind === 'free')).toBe(false)
    expect(castOptions(entry, used, derived).some((o) => o.kind === 'slot')).toBe(true)
  })

  it('Patrulheiro conjura Hunter’s Mark de graça e Bruxo usa Magia de Pacto; Arcana não usa espaço', () => {
    const ranger = derive(autofill({ ...newCharacter(), level: 1 }, catalog, { classSlug: 'ranger' }), catalog)
    expect(freeCasts(ranger.spells.find((s) => s.spell.slug === 'hunters-mark')!, ranger)).toBe(2)
    const warlock = derive(autofill({ ...newCharacter(), level: 11 }, catalog, { classSlug: 'warlock' }), catalog)
    const pact = warlock.spells.find((s) => s.prepared && s.spell.level === 1 && s.sources.every((x) => x === 'Preparada'))!
    expect(castOptions(pact, newPlay(), warlock)).toContainEqual({ kind: 'pact', level: 5 })
    const arcanum = warlock.spells.find((s) => s.sources.includes('Arcana Mística'))!
    expect(castOptions(arcanum, newPlay(), warlock)).toEqual([{ kind: 'free' }])
    expect(castOptions(arcanum, { ...newPlay(), free: { [arcanum.spell.slug]: 1 } }, warlock)).toEqual([])
  })
})

describe('fichas salvas', () => {
  it('antigas ganham o controle zerado; valores estranhos são corrigidos', () => {
    const { play: _play, ...old } = newCharacter()
    expect(normalizeCharacter(old)?.play).toEqual(newPlay())
    expect(normalizePlay({ damage: -4, tempHp: 'x', slots: { 1: 2.7 }, death: { failures: 9 }, concentration: 3 })).toEqual({ ...newPlay(), slots: { 1: 2 }, death: { successes: 0, failures: 3 } })
  })
})
