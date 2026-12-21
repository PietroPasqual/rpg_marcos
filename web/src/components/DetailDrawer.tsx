import { useEffect } from 'react'
import type { Catalog } from '../api/types'
import { ENTITY_LABEL } from '../book/sections'
import { CloseIcon, ExternalLinkIcon } from './Icons'
import { Chip, Markdown } from './ui'

export interface DrawerItem {
  entityType: string
  slug: string
  name: string
  summary?: string
  href: string
}

interface DetailDrawerProps {
  item: DrawerItem | null
  catalog: Catalog | null
  onClose: () => void
}

function DrawerBody({ item, catalog }: { item: DrawerItem; catalog: Catalog | null }) {
  if (!catalog) {
    return item.summary ? <p>{item.summary}</p> : <p className="muted">Carregando detalhes…</p>
  }

  if (item.entityType === 'spells') {
    const spell = catalog.spells.find((s) => s.slug === item.slug)
    if (spell) {
      const comps = [
        spell.components.verbal ? 'V' : null,
        spell.components.somatic ? 'S' : null,
        spell.components.material ? `M${spell.components.material_description ? ` (${spell.components.material_description})` : ''}` : null,
      ]
        .filter(Boolean)
        .join(', ')
      return (
        <div className="drawer-content">
          <div className="drawer-chips">
            <Chip tone="accent">{spell.level === 0 ? 'Truque' : `Nível ${spell.level}`}</Chip>
            <Chip>{spell.school}</Chip>
            {spell.concentration && <Chip tone="warn">Concentração</Chip>}
            {spell.ritual && <Chip tone="good">Ritual</Chip>}
          </div>
          <dl className="facts">
            <dt>Tempo</dt>
            <dd>{spell.casting_time}</dd>
            <dt>Alcance</dt>
            <dd>{spell.range}</dd>
            <dt>Componentes</dt>
            <dd>{comps || '—'}</dd>
            <dt>Duração</dt>
            <dd>{spell.duration}</dd>
            {spell.class_lists.length > 0 && (
              <>
                <dt>Classes</dt>
                <dd>{spell.class_lists.join(', ')}</dd>
              </>
            )}
          </dl>
          <Markdown>{spell.description}</Markdown>
          {spell.higher_levels && (
            <div className="drawer-callout">
              <strong>Em níveis superiores</strong>
              <Markdown>{spell.higher_levels}</Markdown>
            </div>
          )}
        </div>
      )
    }
  }

  if (item.entityType === 'feats') {
    const feat = catalog.feats.find((f) => f.slug === item.slug)
    if (feat) {
      return (
        <div className="drawer-content">
          <div className="drawer-chips">
            <Chip tone="accent">{feat.category}</Chip>
            {feat.level_prerequisite > 1 && <Chip>Nível {feat.level_prerequisite}+</Chip>}
            {feat.repeatable && <Chip tone="good">Repetível</Chip>}
          </div>
          {feat.prerequisite_text && <p className="muted">Pré-requisito: {feat.prerequisite_text}</p>}
          {feat.description && <Markdown>{feat.description}</Markdown>}
          {feat.benefits.map((b) => (
            <div key={b.name} className="drawer-callout">
              <strong>{b.name}</strong>
              <Markdown>{b.description}</Markdown>
            </div>
          ))}
        </div>
      )
    }
  }

  if (item.entityType === 'classes') {
    const cls = catalog.classes.find((c) => c.slug === item.slug)
    if (cls) {
      return (
        <div className="drawer-content">
          <div className="drawer-chips">
            <Chip tone="accent">Dado de vida {cls.hit_point_die}</Chip>
            <Chip>Atributo: {cls.primary_abilities.join(' / ')}</Chip>
            {cls.spellcasting_ability && <Chip tone="good">Conjuração ({cls.spellcasting_ability})</Chip>}
          </div>
          <dl className="facts">
            <dt>Salvaguardas</dt>
            <dd>{cls.saving_throw_proficiencies.join(', ')}</dd>
            <dt>Armaduras</dt>
            <dd>{cls.armor_training.join(', ') || 'Nenhuma'}</dd>
            <dt>Armas</dt>
            <dd>{cls.weapon_proficiencies.join('; ') || 'Nenhuma'}</dd>
            <dt>Subclasses</dt>
            <dd>{cls.subclasses_summary.map((s) => s.name).join(', ') || '—'}</dd>
          </dl>
        </div>
      )
    }
  }

  if (item.entityType === 'species') {
    const sp = catalog.species.find((s) => s.slug === item.slug)
    if (sp) {
      return (
        <div className="drawer-content">
          <div className="drawer-chips">
            <Chip tone="accent">{sp.speed_ft} ft</Chip>
            <Chip>{sp.sizes.join(' / ')}</Chip>
            {sp.darkvision_ft && <Chip tone="good">Visão no escuro {sp.darkvision_ft} ft</Chip>}
          </div>
          {sp.description && <Markdown>{sp.description}</Markdown>}
          {sp.traits.map((t) => (
            <div key={t.slug} className="drawer-callout">
              <strong>{t.name}</strong>
              <Markdown>{t.description}</Markdown>
            </div>
          ))}
        </div>
      )
    }
  }

  if (item.entityType === 'backgrounds') {
    const bg = catalog.backgrounds.find((b) => b.slug === item.slug)
    if (bg) {
      return (
        <div className="drawer-content">
          <div className="drawer-chips">
            <Chip tone="accent">Talento: {bg.origin_feat_name}</Chip>
            <Chip>{bg.ability_scores.join(', ')}</Chip>
          </div>
          <dl className="facts">
            <dt>Perícias</dt>
            <dd>{bg.skill_proficiencies.join(', ')}</dd>
            <dt>Ferramenta</dt>
            <dd>{bg.tool_proficiency || '—'}</dd>
          </dl>
          {bg.description && <Markdown>{bg.description}</Markdown>}
        </div>
      )
    }
  }

  if (item.entityType === 'weapons') {
    const w = catalog.weapons.find((x) => x.slug === item.slug)
    if (w) {
      return (
        <div className="drawer-content">
          <div className="drawer-chips">
            <Chip tone="accent">{w.damage_dice} {w.damage_type}</Chip>
            <Chip>{w.category}</Chip>
            {w.mastery_name && <Chip tone="good">Maestria: {w.mastery_name}</Chip>}
          </div>
          <dl className="facts">
            <dt>Custo</dt>
            <dd>{w.cost_display}</dd>
            <dt>Peso</dt>
            <dd>{w.weight_lb} lb</dd>
            <dt>Propriedades</dt>
            <dd>{w.properties.join(', ') || '—'}</dd>
          </dl>
        </div>
      )
    }
  }

  if (item.entityType === 'armor') {
    const a = catalog.armor.find((x) => x.slug === item.slug)
    if (a) {
      return (
        <div className="drawer-content">
          <div className="drawer-chips">
            <Chip tone="accent">CA {a.ac_formula_display}</Chip>
            <Chip>{a.category}</Chip>
            {a.stealth_disadvantage && <Chip tone="warn">Desvantagem em Furtividade</Chip>}
          </div>
          <dl className="facts">
            <dt>Custo</dt>
            <dd>{a.cost_display}</dd>
            <dt>Peso</dt>
            <dd>{a.weight_lb} lb</dd>
            {a.strength_requirement && (
              <>
                <dt>Força mín.</dt>
                <dd>{a.strength_requirement}</dd>
              </>
            )}
          </dl>
        </div>
      )
    }
  }

  return (
    <div className="drawer-content">
      {item.summary ? <p>{item.summary}</p> : <p className="muted">Abra no Livro de Regras para ver o verbete completo.</p>}
    </div>
  )
}

export function DetailDrawer({ item, catalog, onClose }: DetailDrawerProps) {
  useEffect(() => {
    if (!item) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [item, onClose])

  if (!item) return null

  return (
    <div className="drawer-backdrop no-print" onClick={onClose} role="presentation">
      <aside
        className="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-label={item.name}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="drawer-header">
          <div className="drawer-title-group">
            <span className="eyebrow-pill">{ENTITY_LABEL[item.entityType] ?? 'Consulta rápida'}</span>
            <h2 className="drawer-title">{item.name}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar painel">
            <CloseIcon size={18} />
          </button>
        </header>
        <div className="drawer-body">
          <DrawerBody item={item} catalog={catalog} />
        </div>
        <footer className="drawer-footer">
          <a
            href={item.href}
            className="btn btn-sm"
            onClick={onClose}
          >
            Abrir no Livro de Regras
            <ExternalLinkIcon size={14} />
          </a>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onClose}>
            Continuar na ficha
          </button>
        </footer>
      </aside>
    </div>
  )
}
