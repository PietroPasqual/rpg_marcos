import { ALIGNMENTS } from '../../domain/srd'
import type { Character } from '../../domain/character'
import { SelectField } from '../ui'
import type { StepProps } from './types'

const TEXT_FIELDS: { key: keyof Pick<Character, 'appearance' | 'personality' | 'ideals' | 'bonds' | 'flaws' | 'backstory'>; label: string; placeholder: string; rows: number }[] = [
  { key: 'appearance', label: 'Aparência', placeholder: 'Idade, altura, marcas, roupas e estilo geral…', rows: 3 },
  { key: 'personality', label: 'Traços de personalidade', placeholder: 'Como o personagem age e fala no dia a dia…', rows: 3 },
  { key: 'ideals', label: 'Ideais', placeholder: 'O que ele acredita ou defende acima de tudo…', rows: 2 },
  { key: 'bonds', label: 'Vínculos', placeholder: 'Pessoas, lugares ou promessas que importam para ele…', rows: 2 },
  { key: 'flaws', label: 'Defeitos', placeholder: 'Fraquezas, medos ou teimosias que criam boas cenas…', rows: 2 },
  { key: 'backstory', label: 'História e anotações de mesa', placeholder: 'Origem, motivações e regras da casa/customizações acordadas com o Mestre…', rows: 6 },
]

export function DetailsStep({ character, change }: StepProps) {
  return (
    <div className="step">
      <h2>Detalhes do personagem</h2>
      <p className="lead">Dê vida ao seu personagem. Nada aqui altera as regras, mas tudo aparece na ficha.</p>
      <div className="field-row">
        <label className="field">
          <span className="field-label">Nome</span>
          <input type="text" value={character.name} maxLength={80} onChange={(e) => change((c) => ({ ...c, name: e.target.value }))} />
        </label>
        <SelectField label="Alinhamento" value={character.alignment || null} onChange={(v) => change((c) => ({ ...c, alignment: v ?? '' }))} options={ALIGNMENTS.map((a) => ({ value: a, label: a }))} />
      </div>
      {TEXT_FIELDS.map((f) => (
        <label className="field" key={f.key}>
          <span className="field-label">{f.label}</span>
          <textarea rows={f.rows} placeholder={f.placeholder} value={character[f.key]} onChange={(e) => change((c) => ({ ...c, [f.key]: e.target.value }))} />
        </label>
      ))}
      <div className="custom-slot" role="note">
        <strong>Espaço preparado para personalizações</strong>
        <p className="muted">
          Use o campo de história acima para registrar itens, bênçãos ou regras da casa. A estrutura deste assistente separa as regras oficiais (SRD 5.2.1) da camada visual para facilitar a adição futura de pacotes homebrew sem alterar suas fichas atuais.
        </p>
      </div>
    </div>
  )
}
