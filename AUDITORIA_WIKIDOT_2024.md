# Auditoria e Melhorias — D&D 5e (2024 / SRD 5.2.1) vs. Wikidot 5e 2024

Este documento resume o que foi validado no repositório `rpg_marcos-main`, o que foi **implementado diretamente** na API e no site, e o que fica como **próximos passos** (mantendo 100% de aderência ao SRD 5.2.1 CC-BY 4.0, sem inventar dados não oficiais).

## 1. Melhorias já aplicadas nesta versão

### API (`main_api.py`)
- **`GET /api/v1/classes/{slug}/spells`**: rota dedicada para a lista de magias de uma classe (com filtros `level`, `school`, `concentration`, `ritual`, `q`, `page`, `size`), no padrão das páginas de classe do Wikidot 5e 2024.
- **`GET /api/v1/catalog/facets`**: devolve listas distintas de opções de filtro (`spell_schools`, `spell_damage_types`, `spellcasting_classes`, `weapon_categories`, `weapon_damage_types`, `weapon_properties`, `armor_categories`, `gear_categories`, `magic_item_rarities`, `magic_item_categories`, `monster_types`, `monster_sizes`, `feat_categories`, `rule_tags`) para o frontend montar filtros dinamicamente sem hardcode.
- **`GET /api/v1/equipment/gear`**: adicionado filtro `category` (antes só havia `q`, desalinhado com o filtro da UI).
- **`GET /api/v1/equipment/weapons`**: adicionado filtro `property` (ex.: `Finesse`, `Light`, `Reach`, `Two-Handed`, `Thrown`).
- **`GET /api/v1/species`**: adicionados filtros `size_option` e `has_darkvision`.
- **`GET /api/v1/monsters`**: adicionados filtros `size_option`, `has_legendary_actions` e ordenação `sort` (`cr_asc`, `cr_desc`, `name_asc`, `xp_desc`).
- **`GET /api/v1/search`**: adicionado filtro opcional `types` (lista separada por vírgula) e ranqueamento por relevância (correspondência exata → prefixo → substring).

### Site / Livro de Regras (`web/src/`)
- **`ClassDetail` (`web/src/book/detail/character.tsx`)**: bloco **"Magias de {classe}"** com contagem de truques e magias de círculo e link direto para `#/livro/magias?class=<slug>`.
- **`SpellsPage` (`web/src/book/pages/CatalogPages.tsx`)**:
  - Lê `?class=<slug>` da URL em hash (mantido limpo em `App.tsx`).
  - Novo filtro por **Tipo de dano** (com campo opcional `damage_types?: string[]` em `web/src/api/types.ts`).
  - Alternância **Lista / Tabela** (tabela compacta estilo Wikidot: Nome, Nível, Escola, Tempo, Alcance, Comp., Duração, Tags).
- **`MagicItemsPage`**: alternância **Lista / Tabela** (Nome, Tipo, Raridade, Sintonização).
- **`WeaponsPage`**: novos filtros por **Tipo de dano** e **Propriedade**.
- **`FeatsPage` & `FeatDetail` (`origins.tsx`)**: filtro por **Aumento de atributo (+1)** e cross-link exibindo quais **Antecedentes** concedem cada talento de Origem.
- **`MonstersPage`**: novo filtro por **Tamanho** e seletor de **Ordenação** (`Nome`, `ND ↑`, `ND ↓`, `XP ↓`).
- **`BookHome` (`BookApp.tsx`)**: contadores de registros nos cards de cada seção do catálogo.
- **`styles.css`**: estilos mínimos para `.view-toggle`, `.book-card-count` e `.compact-table`.

## 2. Lacunas e próximos passos recomendados

| Área | Lacuna identificada | Como melhorar |
| :--- | :--- | :--- |
| **Escopo de conteúdo** | SRD 5.2.1 possui 4 antecedentes, 17 talentos e 12 subclasses (enquanto o Wikidot reúne PHB 2024 + suplementos/UA). | Se desejar suporte a homebrew/suplementos próprios, adicionar tabela/pasta de **pacotes opcionais** (`source_book`, `is_srd=false`) sem misturar ao núcleo CC-BY 4.0. |
| **Regras de Crafting e Preços** | No SRD/DMG há tabelas de *Crafting Non-Magical Items*, *Magic Item Tools* e custos por raridade. | Extrair essas tabelas do PDF oficial em `scripts/extract_srd_pdf.py` (o README atual nota que tabelas do glossário não são extraídas) e expor no `/api/v1/magic-items` e `/api/v1/equipment`. |
| **Performance de `post_filters`** | `paginate_query` em `main_api.py` carrega e valida todos os registros em memória quando há filtro sobre coluna JSON (`class_slug`, `damage_type`, `property`). | Normalizar tabelas de junção (`spell_classes`, `weapon_properties`) ou usar JSONB/GIN no PostgreSQL caso o catálogo cresça com pacotes extras. |
| **Consistência de erros e CORS** | `get_class_single_level` usa `HTTPException` genérica em vez de `CatalogNotFoundError`; o `README.md` ainda diz que CORS libera só `GET` e `OPTIONS`, mas `main_api.py` libera `POST/PUT/DELETE` para `accounts.py`. | Padronizar 404 com `problem_response` e atualizar o `README.md`. |
| **Busca no navegador (`BookSearch.tsx`)** | Não há navegação por teclado (`ArrowUp`/`ArrowDown`/`Enter`) nem filtro por categoria no dropdown de busca. | Adicionar estado de índice ativo no `onKeyDown` e chips de filtro (`Magias`, `Monstros`, `Regras`, etc.). |
| **Exportação estática e testes** | `scripts/export_static_site.py` e `web/src/test/catalog.fixture.json` devem ser regenerados após atualizar os dados para incluir `damage_types` no modo estático. | Rodar `python sync_srd_cli.py --reimport`, `python scripts/export_catalog_fixture.py`, `python scripts/export_static_site.py`, `pytest` e `npm test && npm run build`. |
