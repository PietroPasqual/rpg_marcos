import { useEffect, useMemo, useState } from 'react'
import type { Catalog, WeaponData } from '../../api/types'
import { Markdown } from '../../components/Markdown'
import { Chip, Notice } from '../../components/ui'
import { ActiveFilters } from '../../components/ActiveFilters'
import { FilterGrid } from '../../components/FilterGrid'
import { Skeleton } from '../../components/feedback'
import { ABILITY_LABEL } from '../../domain/srd'
import { ClassDetail, SubclassDetail } from '../detail/character'
import { BackgroundDetail, FeatDetail, SpeciesDetail } from '../detail/origins'
import { MagicItemDetail, MonsterDetail, SpellDetail } from '../detail/world'
import { useMagicItems, useMonsters } from '../lazy'
import { MasterDetail } from '../MasterDetail'
import { bookHref } from '../sections'

interface Props {
  catalog: Catalog
  slug?: string
}

const Loading = ({ what }: { what: string }) => <Skeleton kind="list" label={`Carregando ${what}…`} />

// ---------- Personagem ----------

export function ClassesPage({ catalog, slug }: Props) {
  return (
    <MasterDetail
      section="classes"
      title="Classes"
      items={catalog.classes}
      all={catalog.classes}
      selected={slug}
      row={(c) => (
        <>
          <span>{c.name}</span>
          <span className="muted">
            {c.hit_point_die} · {c.primary_abilities.map((a) => a).join('/')}
          </span>
        </>
      )}
      detail={(c) => <ClassDetail cls={c} catalog={catalog} />}
      intro={<p className="muted">As 12 classes do SRD 5.2.1, com tabela de níveis, características, subclasses e opções (Invocações, Metamagia).</p>}
    />
  )
}

export function SubclassesPage({ catalog, slug }: Props) {
  return (
    <MasterDetail
      section="subclasses"
      title="Subclasses"
      items={catalog.subclasses}
      all={catalog.subclasses}
      selected={slug}
      searchText={(s) => `${s.name} ${s.parent_class_name}`}
      row={(s) => (
        <>
          <span>{s.name}</span>
          <span className="muted">{s.parent_class_name}</span>
        </>
      )}
      detail={(s) => <SubclassDetail subclass={s} catalog={catalog} />}
    />
  )
}

export function SpeciesPage({ catalog, slug }: Props) {
  return (
    <MasterDetail
      section="especies"
      title="Espécies"
      items={catalog.species}
      all={catalog.species}
      selected={slug}
      row={(s) => (
        <>
          <span>{s.name}</span>
          <span className="muted">{s.sizes.join(' ou ')} · {s.speed_ft} ft</span>
        </>
      )}
      detail={(s) => <SpeciesDetail species={s} />}
    />
  )
}

export function BackgroundsPage({ catalog, slug }: Props) {
  return (
    <MasterDetail
      section="antecedentes"
      title="Antecedentes"
      items={catalog.backgrounds}
      all={catalog.backgrounds}
      selected={slug}
      row={(b) => (
        <>
          <span>{b.name}</span>
          <span className="muted">{b.origin_feat_name}</span>
        </>
      )}
      detail={(b) => <BackgroundDetail background={b} catalog={catalog} />}
    />
  )
}

export function FeatsPage({ catalog, slug }: Props) {
  const [category, setCategory] = useState('')
  const [ability, setAbility] = useState('')
  const items = useMemo(
    () =>
      catalog.feats.filter(
        (f) => (!category || f.category === category) && (!ability || f.ability_score_increase_options.includes(ability as keyof typeof ABILITY_LABEL)),
      ),
    [catalog.feats, category, ability],
  )
  return (
    <MasterDetail
      section="talentos"
      title="Talentos"
      items={items}
      all={catalog.feats}
      selected={slug}
      filters={
        <>
          <FilterGrid>
            <select aria-label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Todas as categorias</option>
              {['Origin', 'General', 'Fighting Style', 'Epic Boon'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select aria-label="Aumento de atributo" value={ability} onChange={(e) => setAbility(e.target.value)}>
              <option value="">Qualquer atributo</option>
              {(['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'] as const).map((a) => (
                <option key={a} value={a}>
                  +1 {ABILITY_LABEL[a]}
                </option>
              ))}
            </select>
          </FilterGrid>
          <ActiveFilters
            filters={[
              { value: category, clear: setCategory },
              { value: ability, label: `+1 ${ABILITY_LABEL[ability as keyof typeof ABILITY_LABEL]}`, clear: setAbility },
            ]}
          />
        </>
      }
      row={(f) => (
        <>
          <span>{f.name}</span>
          <Chip>{f.category}</Chip>
        </>
      )}
      detail={(f) => <FeatDetail feat={f} catalog={catalog} />}
    />
  )
}

// ---------- Magias ----------

function initialSpellClass(): string {
  const qIndex = location.hash.indexOf('?')
  if (qIndex === -1) return ''
  return new URLSearchParams(location.hash.slice(qIndex + 1)).get('class') ?? ''
}

export function SpellsPage({ catalog, slug }: Props) {
  const [level, setLevel] = useState('')
  const [school, setSchool] = useState('')
  const [cls, setCls] = useState(initialSpellClass)
  useEffect(() => {
    const syncClass = () => {
      const next = initialSpellClass()
      if (next) setCls(next)
    }
    window.addEventListener('hashchange', syncClass)
    return () => window.removeEventListener('hashchange', syncClass)
  }, [])
  const [only, setOnly] = useState('')
  const [damageType, setDamageType] = useState('')
  const [view, setView] = useState<'list' | 'table'>('list')
  const schools = useMemo(() => [...new Set(catalog.spells.map((s) => s.school))].sort(), [catalog.spells])
  const damageTypes = useMemo(() => [...new Set(catalog.spells.flatMap((s) => s.damage_types ?? []))].sort(), [catalog.spells])
  const items = useMemo(
    () =>
      catalog.spells.filter(
        (s) =>
          (!level || s.level === Number(level)) &&
          (!school || s.school === school) &&
          (!cls || s.class_lists.includes(cls)) &&
          (!damageType || (s.damage_types ?? []).includes(damageType)) &&
          (only !== 'concentration' || s.concentration) &&
          (only !== 'ritual' || s.ritual),
      ),
    [catalog.spells, level, school, cls, damageType, only],
  )
  const filters = (
    <>
      <FilterGrid>
        <select aria-label="Nível" value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="">Todos os níveis</option>
          <option value="0">Truques</option>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <option key={n} value={n}>
              Nível {n}
            </option>
          ))}
        </select>
        <select aria-label="Escola" value={school} onChange={(e) => setSchool(e.target.value)}>
          <option value="">Todas as escolas</option>
          {schools.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Classe" value={cls} onChange={(e) => setCls(e.target.value)}>
          <option value="">Todas as classes</option>
          {catalog.classes
            .filter((c) => c.spellcasting_ability)
            .map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
        </select>
        <select aria-label="Tipo de dano" value={damageType} onChange={(e) => setDamageType(e.target.value)}>
          <option value="">Qualquer dano</option>
          {damageTypes.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select aria-label="Característica" value={only} onChange={(e) => setOnly(e.target.value)}>
          <option value="">Qualquer</option>
          <option value="concentration">Só concentração</option>
          <option value="ritual">Só rituais</option>
        </select>
        <div className="view-toggle" role="group" aria-label="Modo de exibição">
          <button type="button" aria-pressed={view === 'list'} className={view === 'list' ? 'btn btn-sm active' : 'btn btn-sm'} onClick={() => setView('list')}>
            Lista
          </button>
          <button type="button" aria-pressed={view === 'table'} className={view === 'table' ? 'btn btn-sm active' : 'btn btn-sm'} onClick={() => setView('table')}>
            Tabela
          </button>
        </div>
      </FilterGrid>
      <ActiveFilters
        filters={[
          { value: level, label: level === '0' ? 'Truques' : `Nível ${level}`, clear: setLevel },
          { value: school, clear: setSchool },
          { value: cls, label: catalog.classes.find((c) => c.slug === cls)?.name, clear: setCls },
          { value: damageType, label: `Dano ${damageType}`, clear: setDamageType },
          { value: only, label: only === 'ritual' ? 'Rituais' : 'Concentração', clear: setOnly },
        ]}
      />
    </>
  )
  if (view === 'table' && !slug) {
    return (
      <div className="entry-page">
        <h2>Magias</h2>
        {filters}
        <p className="muted">{items.length} magias encontradas.</p>
        <div className="table-scroll">
          <table className="book-table compact-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Nível</th>
                <th>Escola</th>
                <th>Tempo</th>
                <th>Alcance</th>
                <th>Comp.</th>
                <th>Duração</th>
                <th>Tags</th>
              </tr>
            </thead>
            <tbody>
              {items.map((s) => {
                const comps = [s.components.verbal && 'V', s.components.somatic && 'S', s.components.material && 'M'].filter(Boolean).join(', ')
                return (
                  <tr key={s.slug}>
                    <th scope="row" className="left">
                      <a href={bookHref('magias', s.slug)}>{s.name}</a>
                    </th>
                    <td>{s.level === 0 ? 'Truque' : s.level}</td>
                    <td>{s.school}</td>
                    <td>{s.casting_time}</td>
                    <td>{s.range}</td>
                    <td>{comps || '—'}</td>
                    <td>{s.duration}</td>
                    <td>
                      {s.concentration && <Chip tone="warn">C</Chip>} {s.ritual && <Chip>R</Chip>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    )
  }
  return (
    <MasterDetail
      section="magias"
      title="Magias"
      items={items}
      all={catalog.spells}
      selected={slug}
      pageSize={80}
      filters={filters}
      row={(s) => (
        <>
          <span>{s.name}</span>
          <span className="muted">
            {s.level === 0 ? 'Truque' : `Nível ${s.level}`} · {s.school}
          </span>
          {s.concentration && <Chip tone="warn">C</Chip>}
          {s.ritual && <Chip>R</Chip>}
        </>
      )}
      detail={(s) => <SpellDetail spell={s} catalog={catalog} />}
    />
  )
}

// ---------- Equipamento ----------

function WeaponCard({ weapon, catalog }: { weapon: WeaponData; catalog: Catalog }) {
  const mastery = catalog.masteries.find((m) => m.slug === weapon.mastery_slug)
  return (
    <div className="entry detail-card">
      <h3>{weapon.name}</h3>
      <p className="muted">
        {weapon.category} · {weapon.damage_dice} {weapon.damage_type}
        {weapon.versatile_damage_dice ? ` (${weapon.versatile_damage_dice} a duas mãos)` : ''} · {weapon.cost_display} · {weapon.weight_lb} lb
      </p>
      <p>
        <strong>Propriedades:</strong> {weapon.properties.join(', ') || '—'} (<a href={bookHref('regras', 'book-equipment-properties')}>regras das propriedades</a>)
      </p>
      {mastery && (
        <>
          <p>
            <strong>Maestria: {mastery.name}.</strong>
          </p>
          <Markdown>{mastery.description}</Markdown>
        </>
      )}
    </div>
  )
}

export function WeaponsPage({ catalog, slug }: Props) {
  const [category, setCategory] = useState('')
  const [mastery, setMastery] = useState('')
  const [damageType, setDamageType] = useState('')
  const [property, setProperty] = useState('')
  const damageTypes = useMemo(() => [...new Set(catalog.weapons.map((w) => w.damage_type))].sort(), [catalog.weapons])
  const properties = useMemo(() => [...new Set(catalog.weapons.flatMap((w) => w.properties.map((p) => p.split(' ')[0]!.replace(/[,(].*/, ''))).filter(Boolean))].sort(), [catalog.weapons])
  const items = catalog.weapons.filter(
    (w) =>
      (!category || w.category === category) &&
      (!mastery || w.mastery_slug === mastery) &&
      (!damageType || w.damage_type === damageType) &&
      (!property || w.properties.some((p) => p.toLowerCase().startsWith(property.toLowerCase()))),
  )
  const selected = slug ? catalog.weapons.find((w) => w.slug === slug) : undefined
  return (
    <div className="entry-page">
      <h2>Armas</h2>
      <FilterGrid>
        <select aria-label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Todas as categorias</option>
          {[...new Set(catalog.weapons.map((w) => w.category))].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Maestria" value={mastery} onChange={(e) => setMastery(e.target.value)}>
          <option value="">Todas as maestrias</option>
          {catalog.masteries.map((m) => (
            <option key={m.slug} value={m.slug}>
              {m.name}
            </option>
          ))}
        </select>
        <select aria-label="Tipo de dano" value={damageType} onChange={(e) => setDamageType(e.target.value)}>
          <option value="">Qualquer dano</option>
          {damageTypes.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <select aria-label="Propriedade" value={property} onChange={(e) => setProperty(e.target.value)}>
          <option value="">Qualquer propriedade</option>
          {properties.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </FilterGrid>
      <ActiveFilters
        filters={[
          { value: category, clear: setCategory },
          { value: mastery, label: `Maestria ${catalog.masteries.find((m) => m.slug === mastery)?.name}`, clear: setMastery },
          { value: damageType, label: `Dano ${damageType}`, clear: setDamageType },
          { value: property, clear: setProperty },
        ]}
      />
      {selected && <WeaponCard weapon={selected} catalog={catalog} />}
      <div className="table-scroll">
        <table className="book-table">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Dano</th>
              <th>Propriedades</th>
              <th>Maestria</th>
              <th>Peso</th>
              <th>Custo</th>
            </tr>
          </thead>
          <tbody>
            {items.map((w) => (
              <tr key={w.slug} className={w.slug === slug ? 'selected' : ''}>
                <th scope="row" className="left">
                  <a href={bookHref('armas', w.slug)}>{w.name}</a>
                </th>
                <td>
                  {w.damage_dice} {w.damage_type}
                </td>
                <td className="left">{w.properties.join(', ') || '—'}</td>
                <td>{w.mastery_name}</td>
                <td>{w.weight_lb} lb</td>
                <td>{w.cost_display}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Maestrias de arma</h3>
      <ul className="plain">
        {catalog.masteries.map((m) => (
          <li key={m.slug}>
            <strong>{m.name}.</strong> {m.effect_summary}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ArmorPage({ catalog, slug }: Props) {
  const selected = slug ? catalog.armor.find((a) => a.slug === slug) : undefined
  return (
    <div className="entry-page">
      <h2>Armaduras</h2>
      {slug && !selected && <Notice tone="warn">Armadura “{slug}” não encontrada.</Notice>}
      <div className="table-scroll">
        <table className="book-table">
          <thead>
            <tr>
              <th>Armadura</th>
              <th>Categoria</th>
              <th>Classe de Armadura</th>
              <th>Força</th>
              <th>Furtividade</th>
              <th>Peso</th>
              <th>Custo</th>
            </tr>
          </thead>
          <tbody>
            {catalog.armor.map((a) => (
              <tr key={a.slug} className={a.slug === slug ? 'selected' : ''}>
                <th scope="row" className="left">
                  <a href={bookHref('armaduras', a.slug)}>{a.name}</a>
                </th>
                <td>{a.category}</td>
                <td>{a.ac_formula_display}</td>
                <td>{a.strength_requirement ?? '—'}</td>
                <td>{a.stealth_disadvantage ? 'Desvantagem' : '—'}</td>
                <td>{a.weight_lb} lb</td>
                <td>{a.cost_display}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">
        Regras de vestir, tirar e treinamento com armaduras: <a href={bookHref('regras', 'book-equipment-armor')}>capítulo Armor</a>.
      </p>
    </div>
  )
}

export function ToolsPage({ catalog, slug }: Props) {
  return (
    <MasterDetail
      section="ferramentas"
      title="Ferramentas"
      items={catalog.tools}
      all={catalog.tools}
      selected={slug}
      row={(t) => (
        <>
          <span>{t.name}</span>
          <span className="muted">{t.category} · {t.cost_display}</span>
        </>
      )}
      detail={(t) => (
        <article className="entry">
          <h2>{t.name}</h2>
          <p className="chips">
            <Chip>{t.category}</Chip>
            <Chip>{ABILITY_LABEL[t.ability]}</Chip>
            <Chip>{t.cost_display}</Chip>
            <Chip>{t.weight_lb} lb</Chip>
          </p>
          <Markdown>{t.description}</Markdown>
        </article>
      )}
    />
  )
}

export function GearPage({ catalog, slug }: Props) {
  const [category, setCategory] = useState('')
  const items = useMemo(() => catalog.gear.filter((g) => !category || g.category === category), [catalog.gear, category])
  return (
    <MasterDetail
      section="equipamentos"
      title="Equipamento de aventura"
      items={items}
      all={catalog.gear}
      selected={slug}
      filters={
        <select aria-label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Todas as categorias</option>
          {[...new Set(catalog.gear.map((g) => g.category))].sort().map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      }
      row={(g) => (
        <>
          <span>{g.name}</span>
          <span className="muted">{g.category} · {g.cost_display}</span>
        </>
      )}
      detail={(g) => (
        <article className="entry">
          <h2>{g.name}</h2>
          <p className="chips">
            <Chip>{g.category}</Chip>
            <Chip>{g.cost_display}</Chip>
            <Chip>{g.weight_lb} lb</Chip>
          </p>
          <Markdown>{g.description}</Markdown>
          {g.pack_contents.length > 0 && (
            <>
              <h4>Conteúdo</h4>
              <ul>
                {g.pack_contents.map((i) => (
                  <li key={i.item_slug}>
                    {i.quantity}× {i.item_name}
                  </li>
                ))}
              </ul>
            </>
          )}
        </article>
      )}
    />
  )
}

// ---------- Itens mágicos e monstros ----------

export function MagicItemsPage({ catalog, slug }: Props) {
  const { data, error } = useMagicItems()
  const [rarity, setRarity] = useState('')
  const [category, setCategory] = useState('')
  const [attune, setAttune] = useState('')
  const [view, setView] = useState<'list' | 'table'>('list')
  const items = useMemo(
    () =>
      (data ?? []).filter(
        (i) => (!rarity || i.rarity === rarity) && (!category || i.item_category === category) && (!attune || i.requires_attunement === (attune === 'yes')),
      ),
    [data, rarity, category, attune],
  )
  if (error) return <Notice tone="error">{error}</Notice>
  if (!data) return <Loading what="os itens mágicos" />
  const categories = [...new Set(data.map((i) => i.item_category))].sort()
  const filters = (
    <>
      <FilterGrid>
        <select aria-label="Raridade" value={rarity} onChange={(e) => setRarity(e.target.value)}>
          <option value="">Todas as raridades</option>
          {['Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Artifact'].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <select aria-label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Todas as categorias</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Sintonização" value={attune} onChange={(e) => setAttune(e.target.value)}>
          <option value="">Sintonização: qualquer</option>
          <option value="yes">Exige sintonização</option>
          <option value="no">Sem sintonização</option>
        </select>
        <div className="view-toggle" role="group" aria-label="Modo de exibição">
          <button type="button" aria-pressed={view === 'list'} className={view === 'list' ? 'btn btn-sm active' : 'btn btn-sm'} onClick={() => setView('list')}>
            Lista
          </button>
          <button type="button" aria-pressed={view === 'table'} className={view === 'table' ? 'btn btn-sm active' : 'btn btn-sm'} onClick={() => setView('table')}>
            Tabela
          </button>
        </div>
      </FilterGrid>
      <ActiveFilters
        filters={[
          { value: rarity, clear: setRarity },
          { value: category, clear: setCategory },
          { value: attune, label: attune === 'yes' ? 'Exige sintonização' : 'Sem sintonização', clear: setAttune },
        ]}
      />
    </>
  )
  if (view === 'table' && !slug) {
    return (
      <div className="entry-page">
        <h2>Itens mágicos</h2>
        {filters}
        <p className="muted">{items.length} itens encontrados.</p>
        <div className="table-scroll">
          <table className="book-table compact-table">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Tipo</th>
                <th>Raridade</th>
                <th>Sintonização</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.slug}>
                  <th scope="row" className="left">
                    <a href={bookHref('itens-magicos', i.slug)}>{i.name}</a>
                  </th>
                  <td>{i.item_category}</td>
                  <td>{i.rarity}</td>
                  <td>{i.requires_attunement ? 'Sim' : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }
  return (
    <MasterDetail
      section="itens-magicos"
      title="Itens mágicos"
      items={items}
      all={data}
      selected={slug}
      pageSize={60}
      filters={filters}
      row={(i) => (
        <>
          <span>{i.name}</span>
          <span className="muted">
            {i.rarity} · {i.item_category}
          </span>
        </>
      )}
      detail={(i) => <MagicItemDetail item={i} catalog={catalog} />}
      intro={<p className="muted">{data.length} itens mágicos do SRD (inclui as variantes por tipo de arma e armadura). Use os filtros e a busca.</p>}
    />
  )
}

const CR_GROUPS: { label: string; min: number; max: number }[] = [
  { label: 'ND 0 a 1', min: 0, max: 1 },
  { label: 'ND 2 a 4', min: 2, max: 4 },
  { label: 'ND 5 a 10', min: 5, max: 10 },
  { label: 'ND 11 a 16', min: 11, max: 16 },
  { label: 'ND 17 ou mais', min: 17, max: 99 },
]

export function MonstersPage({ slug }: Omit<Props, 'catalog'>) {
  const { data, error } = useMonsters()
  const [type, setType] = useState('')
  const [sizeFilter, setSizeFilter] = useState('')
  const [group, setGroup] = useState('')
  const [sortBy, setSortBy] = useState<'name' | 'cr_asc' | 'cr_desc' | 'xp_desc'>('name')
  const items = useMemo(() => {
    const range = CR_GROUPS.find((g) => g.label === group)
    return (data ?? [])
      .filter(
        (m) =>
          (!type || m.creature_type === type) &&
          (!sizeFilter || m.size.includes(sizeFilter)) &&
          (!range || (m.cr_numeric >= range.min && m.cr_numeric <= range.max)),
      )
      .sort((a, b) => {
        if (sortBy === 'cr_asc') return a.cr_numeric - b.cr_numeric || a.name.localeCompare(b.name)
        if (sortBy === 'cr_desc') return b.cr_numeric - a.cr_numeric || a.name.localeCompare(b.name)
        if (sortBy === 'xp_desc') return b.xp - a.xp || a.name.localeCompare(b.name)
        return a.name.localeCompare(b.name)
      })
  }, [data, type, sizeFilter, group, sortBy])
  if (error) return <Notice tone="error">{error}</Notice>
  if (!data) return <Loading what="os monstros" />
  const types = [...new Set(data.map((m) => m.creature_type))].sort()
  const sizes = [...new Set(data.flatMap((m) => m.size))].sort()
  return (
    <MasterDetail
      section="monstros"
      title="Monstros e animais"
      items={items}
      all={data}
      selected={slug}
      filters={
        <>
          <FilterGrid>
            <select aria-label="Tipo de criatura" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">Todos os tipos</option>
              {types.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <select aria-label="Tamanho" value={sizeFilter} onChange={(e) => setSizeFilter(e.target.value)}>
              <option value="">Todos os tamanhos</option>
              {sizes.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select aria-label="Nível de Desafio" value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="">Todos os ND</option>
              {CR_GROUPS.map((g) => (
                <option key={g.label}>{g.label}</option>
              ))}
            </select>
            <select aria-label="Ordenar por" value={sortBy} onChange={(e) => setSortBy(e.target.value as 'name' | 'cr_asc' | 'cr_desc' | 'xp_desc')}>
              <option value="name">Ordenar: Nome</option>
              <option value="cr_asc">Ordenar: ND ↑</option>
              <option value="cr_desc">Ordenar: ND ↓</option>
              <option value="xp_desc">Ordenar: XP ↓</option>
            </select>
          </FilterGrid>
          <ActiveFilters
            filters={[
              { value: type, clear: setType },
              { value: sizeFilter, clear: setSizeFilter },
              { value: group, clear: setGroup },
            ]}
          />
        </>
      }
      row={(m) => (
        <>
          <span>{m.name}</span>
          <span className="muted">
            ND {m.challenge_rating} · {m.creature_type}
          </span>
        </>
      )}
      detail={(m) => <MonsterDetail monster={m} />}
      intro={<p className="muted">{data.length} criaturas do SRD 5.2.1, com fichas completas. Regras para usar monstros em <a href={bookHref('regras')}>Regras do jogo</a>.</p>}
    />
  )
}
