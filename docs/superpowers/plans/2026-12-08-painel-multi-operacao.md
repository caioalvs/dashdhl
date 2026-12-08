# Painel multi-operação (MELI · Shopee · Amazon) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o painel para o layout B (faixa amarela + abas horizontais + seletor de operação) e adicionar ETA/ETD de Shopee e Amazon.

**Architecture:** O MELI continua no código atual (`app.js`, `DASHBOARD_DATA`). Cada operação nova ganha um adaptador em `ops/<op>.js` que converte a linha do CSV no mesmo objeto que `mapEtaRow`/`mapEtdRow` produzem; as regras de prazo/km/h saem do `enrichData` para funções puras em `ops/regras.js`, usadas pelas 3 operações. `refreshEta`/`refreshEtd` passam a ler as linhas da operação ativa.

**Tech Stack:** HTML/CSS/JS puro, Chart.js, sem build. Testes com `node` + `assert` (sem framework). Servidor local `python server.py` → `http://localhost:8000/index.html`.

**Spec:** `docs/superpowers/specs/2026-12-08-painel-multi-operacao-design.md`

## Global Constraints
- Cores: amarelo `#FFCC00`, vermelho `#D40511`. Topo amarelo; botão de operação selecionado = fundo vermelho, texto branco.
- Faixas ETD: `<0` ou `>55` = vermelho "Possível atraso"; `≤46` verde "No prazo"; `47–55` amarelo "Risco"; sem km/h = cinza "Sem dado".
- ETA: real < previsto = verde "No prazo"; real ≥ previsto = vermelho "Atrasado" (`atrasoMin` arredondado); real vazio = cinza "Aguardando chegada"; 1ª bipada e 2ª coleta pendente = cinza "Aguardando 2ª coleta".
- Chave por operação: MELI "Protocolo", Shopee "LT", Amazon "VRID".
- Shopee/Amazon leem colunas **pelo nome do cabeçalho** (`pick`), nunca por letra.
- Operação lembrada em `localStorage` chave `dhl_op` (valores `meli`|`shopee`|`amazon`), com try/catch.
- Operação sem URL de CSV configurada → botão dela não aparece.
- Toda publicação (push na `main`) só com OK explícito do Caio; bump de `app.js?v=N` (hoje `v=64`) e dos `ops/*.js?v=N`.
- Publicar CSV de planilha na web só com OK do Caio, e só as abas ETA/ETD (Shopee: `ETA-CPT`, `ETD`; Amazon: `ETA`, `ETD`).
- Nenhum dado real (nome de motorista, placa, VRID, LT) em arquivo commitado: fixtures de teste usam só cabeçalhos reais + valores inventados.

## Review Focus
- Cabeçalho renomeado/ausente na planilha Shopee/Amazon → campo vazio + aviso na saúde dos dados, tela não quebra (teste em Task 4).
- Viagem Shopee/Amazon finalizada/cancelada não pode aparecer como ativa no ETD (`finalizada=true` para Status "Concluído"/"Cancelado"/"Finalizad*"; teste em Task 4 e 5).
- `#N/A`, `#REF!` e "Sem vínculo no ELOG" nas células → tratados como vazio, nunca como data/número (teste em Task 4 e 5).
- Trocar de operação com uma aba que não existe nela (ex. Docs → Shopee) cai na ETA, e os filtros da ETA/ETD da operação anterior não vazam para a nova (`filters.eta`/`filters.etd` limpos na troca; teste manual em Task 3).
- Clique em linha de Shopee/Amazon não abre o drawer de detalhe do MELI (que depende da Base/SM): na v1 o clique não faz nada fora do MELI (verificação em Task 4).

---

## Arquivos
| Arquivo | Responsabilidade |
|---|---|
| `ops/util.js` (novo) | `normKey`, `indexRow`, `pick`, `parseDateBR`, `parseNum`, `isNA` movidos do `app.js` (funções globais, também `module.exports` para o node) |
| `ops/regras.js` (novo) | `classificarEta(d)`, `classificarEtd(d)` — regras puras |
| `ops/shopee.js`, `ops/amazon.js` (novos) | config + `mapEta(row)`/`mapEtd(row)` da operação |
| `ops/operacoes.js` (novo) | registro `OPERACOES` (meli/shopee/amazon: rótulo, chave, abas, URLs CSV, adaptador) |
| `tests/*.test.js` (novos) | testes node; rodar `node tests/<arquivo>.test.js` |
| `app.js` | usa `classificar*`, estado `OP_ATIVA`, `setOperacao`, `opRows`, carga por operação |
| `index.html` | layout B (topo, seletor, abas), ordem dos `<script>` |

Ordem de scripts no `index.html`: `data.js` → `ops/util.js` → `ops/regras.js` → `ops/shopee.js` → `ops/amazon.js` → `ops/operacoes.js` → `app.js`.

Padrão de cada `ops/*.js` (funciona no navegador e no node):
```js
(function(g){
  const api = { /* funções */ };
  Object.assign(g, api);
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
```
Nos testes, `require('../ops/util.js')` antes dos adaptadores (eles usam `pick`/`parseDateBR` globais).

---

# FASE 1 — Layout B + seletor (só MELI)

### Task 1: Extrair helpers e regras para `ops/`

**Files:**
- Create: `ops/util.js`, `ops/regras.js`, `tests/regras.test.js`
- Modify: `app.js:3913-3990` (remover `normKey`, `indexRow`, `pick`, `parseDateBR`, `parseNum` e `isNA` — onde estiver — após mover), `app.js:427-441` e `app.js:457-469` (trocar pelo uso das funções), `index.html` (scripts)

**Interfaces:**
- Produces: `classificarEta(d) -> void` lê `d.horarioReal`, `d.horarioMax`, `d.segundaBipagem`, `d.segundaBipagemReal`; grava `d.tem2Coleta`, `d.coletasCompletas`, `d.classificacao` (`'verde'|'vermelho'|'cinza'`), `d.classificacaoTexto`, `d.atrasoMin`.
- Produces: `classificarEtd(d) -> void` lê `d.kmMedio`; grava `d.kmNegativo`, `d.risco` (`'verde'|'amarelo'|'vermelho'|'cinza'`), `d.riscoTexto`.
- Produces: globais `normKey, indexRow, pick, parseDateBR, parseNum, isNA` (mesmas assinaturas de hoje).

- [ ] **Step 1: Antes de mexer, gravar a foto dos números atuais.** Com `python server.py` rodando, no navegador interno em `http://localhost:8000/index.html`, rodar no console e salvar o JSON em `C:\Users\caioa\AppData\Local\Temp\...\scratchpad\baseline.json` (fora do repo):
```js
({eta: DASHBOARD_DATA.eta.map(d=>[d.protocolo,d.classificacao,d.atrasoMin]),
  etd: DASHBOARD_DATA.etd.map(d=>[d.protocolo,d.risco]),
  badges: [...document.querySelectorAll('.tab-badge')].map(b=>b.id+'='+b.textContent)})
```
- [ ] **Step 2: Escrever `tests/regras.test.js`** com `assert.strictEqual` para:
  - `classificarEtd({kmMedio:46})` → `risco 'verde'`, texto `'No prazo'`; `47` → `'amarelo'`/`'Risco'`; `55` → `'amarelo'`; `56` → `'vermelho'`/`'Possível atraso'`; `-3` → `'vermelho'` e `kmNegativo true`; `null` → `'cinza'`/`'Sem dado'`.
  - `classificarEta` com `horarioMax '2026-12-08T10:00'`, `horarioReal '2026-12-08T09:59'` → `'verde'`; real `10:00` → `'vermelho'`, `atrasoMin 0`; real `10:31` → `atrasoMin 31`; real `null` → `'cinza'`/`'Aguardando chegada'`; `segundaBipagem '08/12/2026 11:00'`, `segundaBipagemReal 'NÃO'`, real 09:00 → `'cinza'`/`'Aguardando 2ª coleta'`.
- [ ] **Step 3: Rodar** `node tests/regras.test.js` → falha com `Cannot find module '../ops/regras.js'`.
- [ ] **Step 4: Criar `ops/util.js` e `ops/regras.js`** movendo o código existente (corpo das regras = linhas `app.js:427-441` e `457-469`, sem mudar lógica). Remover as definições movidas do `app.js`; no `enrichData`, chamar `classificarEta(d)` / `classificarEtd(d)` nos mesmos pontos. Adicionar os 2 `<script>` no `index.html` antes do `app.js`.
- [ ] **Step 5: Rodar** `node tests/regras.test.js` → `ok` (sem exceção) e `node --check app.js` → sem saída.
- [ ] **Step 6: Conferir que nada mudou:** recarregar o painel local, rodar o snippet do Step 1 e comparar com `baseline.json` → idêntico (mesmos protocolos, classes e badges, considerando que a planilha pode ter atualizado: se diferir, gravar baseline e comparação no mesmo minuto).
- [ ] **Step 7: Commit (local, sem push)**
```bash
git add ops/util.js ops/regras.js tests/regras.test.js app.js index.html
git commit -m "refactor: regras de ETA/ETD e helpers de leitura em ops/ (sem mudança de comportamento)"
```

### Task 2: Layout B (topo amarelo + abas horizontais)

**Files:**
- Modify: `index.html` (markup do topo/nav em `:~700-725` e CSS da sidebar/topbar/barra inferior do celular)

**Interfaces:**
- Produces: `<div class="op-seg" id="op-seg">` com `<button class="op-btn" data-op="meli|shopee|amazon">MELI|Shopee|Amazon<span class="op-dot"></span></button>`; os `.tab-btn[data-tab]` existentes passam para `<nav class="tabs-row">` abaixo do topo (mesmos `data-tab`, mesmos `#badge*`).

- [ ] **Step 1: Markup.** Topo amarelo: logo, "Torre de Controle", `#op-seg`, busca global existente à direita. Linha `.tabs-row` com os `.tab-btn` atuais (texto, sem ícone grande). Remover a sidebar e a barra inferior do celular (o JS que as usa continua funcionando por `data-tab`).
- [ ] **Step 2: CSS.**
  - `.tabs-row`: fundo branco, borda inferior; `.tab-btn.active` com sublinhado vermelho de 3 px; `.tab-badge` em pílula vermelha.
  - `.op-btn.on`: fundo `#D40511`, texto branco. `.op-dot`: 7 px vermelho, escondido por padrão e mostrado quando `.op-btn.crit`.
  - Em `max-width:768px`, `.tabs-row` com `overflow-x:auto; white-space:nowrap`, sem rolagem horizontal da página.
  - Conferir o tema escuro (`body.noc`), o modo telão, o PDF e o modo compacto.
- [ ] **Step 3: Verificar no navegador interno** em 1400×900 e no preset `mobile`: abas clicáveis, badges com os mesmos números do `baseline.json`, sem rolagem horizontal da página, topo sem estouro (o estouro de 1400 px de hoje deve sumir). Screenshot das duas larguras.
- [ ] **Step 4: Commit (local)** — `git commit -m "layout: topo amarelo com seletor de operação e abas horizontais (layout B)"`

### Task 3: Estado da operação e seletor

**Files:**
- Create: `ops/operacoes.js`
- Modify: `app.js` (`bindTabs` `:3423`, `saveView`/`restoreView` `:3452-3468`, `renderAll` `:3349`, `boot` `:3673`), `index.html` (rótulo da chave nos `<th>`)

**Interfaces:**
- Consumes: `.op-btn[data-op]`, `.tab-btn[data-tab]` (Task 2).
- Produces:
  - `OPERACOES = { meli:{rotulo:'MELI', chave:'Protocolo', abas:'todas', csv:null}, shopee:{rotulo:'Shopee', chave:'LT', abas:['eta','etd'], csv:{eta:'', etd:''}, adaptador:'SHOPEE'}, amazon:{rotulo:'Amazon', chave:'VRID', abas:['eta','etd'], csv:{eta:'', etd:''}, adaptador:'AMAZON'} }` em `ops/operacoes.js`.
  - `let OP_ATIVA = 'meli'` e `OPS_DATA = { shopee:{eta:[],etd:[]}, amazon:{eta:[],etd:[]} }` em `app.js`.
  - `setOperacao(op: string) -> void`: grava `OP_ATIVA` e `dhl_op`; esconde `.tab-btn` cujo `data-tab` não está em `OPERACOES[op].abas` (`'todas'` = todas); se a aba ativa sumiu, `activateTab('eta')`; zera os arrays de `filters.eta` e `filters.etd`; troca o texto de todo `[data-lbl="chave"]` por `OPERACOES[op].chave`; chama `renderAll()`.
  - `opRows(tab: 'eta'|'etd') -> Array`: `DASHBOARD_DATA[tab]` no MELI, senão `OPS_DATA[OP_ATIVA][tab]`.
  - `atualizarPontosOp() -> void`: liga `.crit` no `.op-btn` de cada operação com algum ETA `classificacao==='vermelho'` ou ETD `risco==='vermelho'` e `!finalizada`.

- [ ] **Step 1: Criar `ops/operacoes.js`** com o registro acima (URLs vazias por enquanto).
- [ ] **Step 2: No `app.js`:**
  - `refreshEta`/`refreshEtd` passam a usar `opRows('eta'|'etd')` no lugar de `DASHBOARD_DATA.eta/etd`.
  - `renderAll` chama `atualizarPontosOp()`.
  - `boot` lê `dhl_op` (try/catch; valor inválido ou operação sem URL → `'meli'`) e chama `setOperacao`.
  - Esconder `.op-btn` cuja operação tem `csv` com URL vazia.
  - Busca global (`bindGlobalSearch`, abre o drawer do MELI) fica escondida quando `OP_ATIVA !== 'meli'` (v1).
- [ ] **Step 3: `index.html`:** os `<th>` de Protocolo das tabelas ETA e ETD ganham `data-lbl="chave"`.
- [ ] **Step 4: Verificar no navegador interno:**
  - com URLs vazias só aparece o botão MELI e os números batem com `baseline.json`;
  - forçando `OPERACOES.shopee.csv.eta='x'` no console e chamando `setOperacao('shopee')`: só ETA/ETD visíveis, `<th>` diz "LT", a aba Docs aberta antes cai na ETA, a tabela vem vazia sem erro no console;
  - voltar a `setOperacao('meli')` traz todas as abas de volta;
  - recarregar mantém a operação.
- [ ] **Step 5: `node --check app.js`; commit (local)** — `git commit -m "feat: seletor de operação (dhl_op) com abas por operação"`
- [ ] **Step 6: Publicar Fase 1.** Bump `app.js?v=65` e `ops/*.js?v=65`. Pedir OK do Caio com screenshots desktop/celular. Com OK: `git push origin main`; esperar o Pages servir `v=65`.

# FASE 2 — Shopee

### Task 4: Adaptador Shopee + carga

**Files:**
- Create: `ops/shopee.js`, `tests/shopee.test.js`
- Modify: `ops/operacoes.js` (URLs), `app.js` (`loadFromSheets` `:4250`, `updateDataHealth`, clique de linha ETA/ETD)

**Interfaces:**
- Consumes: `pick`, `indexRow`, `parseDateBR`, `parseNum`, `isNA` (Task 1); `classificarEta`, `classificarEtd` (Task 1); `OPERACOES`, `OPS_DATA`, `opRows` (Task 3).
- Produces: `SHOPEE = { mapEta(row)->obj, mapEtd(row)->obj, cabecalhosEsperados:{eta:string[], etd:string[]} }`. Os objetos têm os campos que `refreshEta`/`refreshEtd` usam, já com `classificar*` aplicado e `finalizada` calculado.
- Produces: `carregarOperacao(op) -> Promise<void>`: busca os CSVs da operação com o `fetchTab`/`parseCsv` existentes, aplica o adaptador, filtra linhas sem chave e grava `OPS_DATA[op]`; registra em `DASHBOARD_DATA._loadErrors` os cabeçalhos esperados que não vieram.

Mapeamento (cabeçalho real → campo), conferir contra a 1ª linha do CSV publicado antes de codar:

| ETA-CPT | campo | ETD | campo |
|---|---|---|---|
| LT | protocolo | PROTOCOLO | protocolo |
| Origem x Destino | rota | Nomenclatura | rota |
| MOTORISTA | motorista | Veiculo | placa |
| Veiculo | placa | CPT PROGRAMADO | cpt |
| ETA ORIGEM | horarioMax | ETD PROGAMADO | etaDestino |
| Horario chegada | horarioReal | ORIGEM / DESTINO | origem / destino |
| Status | status | SM / Status SM | sm / statusSM |
| Tipo de viagem | tipoRota | Posição | posicaoAtual |
| CPT PROGAMADO / CPT REAL | cpt / cptReal | KM faltante | kmFaltante |
| Status emissão | statusEmissao | Km/H(Média) | kmMedio |
| | | Velocidade | velocidadeAtual |
| | | Status | status |
| | | Atraso Calculado | substatus |

`finalizada = /finaliz|cancel|conclu/i.test(status)`. `segundaBipagem`/`segundaBipagemReal` = `''` (Shopee tem 1 coleta). `pacotes` = `null` (a ETD Shopee não tem a coluna hoje).

- [ ] **Step 1: Publicar o CSV (com OK do Caio).**
  - Na planilha "Controle de turno Shopee", em Arquivo > Compartilhar > Publicar na Web, publicar só `ETA-CPT` e `ETD`, formato CSV. Pela conta do Caio no Chrome, ou o Caio faz e cola os links.
  - Gravar as 2 URLs em `OPERACOES.shopee.csv`.
  - Baixar o CSV uma vez e conferir a linha 1 contra a tabela acima. Se algum nome divergir, ajustar o alias.
- [ ] **Step 2: Escrever `tests/shopee.test.js`.** Fixture inline com os cabeçalhos reais e 4 linhas inventadas (`LT0TEST1..4`):
  - ETA: chegada 09:00 / prevista 10:00 → `classificacao 'verde'`; chegada vazia → `'cinza'`; célula `'#N/A'` em ETA ORIGEM → `horarioMax null` e `'cinza'`.
  - ETD: `Km/H(Média)` `'58'` → `risco 'vermelho'`; `'45'` → `'verde'`; Status `'CANCELADO'` → `finalizada true`; `Velocidade` `'#N/A'` → `velocidadeAtual null`.
  - Linha sem a coluna `Km/H(Média)` no cabeçalho → `kmMedio null`, `risco 'cinza'`, sem exceção.
- [ ] **Step 3: Rodar** `node tests/shopee.test.js` → falha com `Cannot find module '../ops/shopee.js'`.
- [ ] **Step 4: Implementar `ops/shopee.js`** (aliases pelo nome, `isNA` → vazio) e `carregarOperacao` no `app.js`. `boot`/auto-refresh chamam `carregarOperacao` para cada operação com URL, em paralelo com o MELI (`Promise.allSettled`; falha de uma não derruba as outras). Clique de linha ETA/ETD só abre `openDetail` quando `OP_ATIVA==='meli'`. Coluna/KPI de pacotes escondidos quando todas as linhas da operação têm `pacotes` nulo.
- [ ] **Step 5: Rodar** `node tests/shopee.test.js` e `node tests/regras.test.js` → ok; `node --check app.js`.
- [ ] **Step 6: Conferir com a planilha:**
  - no painel local, Shopee → ETA e ETD: o total de linhas é igual ao nº de LTs não vazios de cada aba;
  - 5 LTs escolhidos batem célula a célula (chegada, km/h, faixa) com a planilha aberta;
  - o MELI continua igual ao `baseline.json`;
  - o clique em linha da Shopee não abre o drawer.
- [ ] **Step 7: Commit (local)** e **publicar Fase 2** com OK do Caio (bump `v=66`).

# FASE 3 — Amazon

### Task 5: Adaptador Amazon

**Files:**
- Create: `ops/amazon.js`, `tests/amazon.test.js`
- Modify: `ops/operacoes.js` (URLs)

**Interfaces:**
- Consumes: o mesmo que a Task 4 + `carregarOperacao` (Task 4).
- Produces: `AMAZON = { mapEta, mapEtd, cabecalhosEsperados }`, mesmo contrato da `SHOPEE`.

| ETA | campo | ETD | campo |
|---|---|---|---|
| VRID | protocolo | VRID | protocolo |
| Nomenclatura | rota | Nomenclatura | rota |
| Motorista | motorista | Cavalo | placa |
| Cavalo | placa | CPT Programado | cpt |
| ETA ORIGEM | horarioMax | ETA_Destino 1/2/3 | etaDestino = o último não vazio (3 → 2 → 1) |
| Bipagem Real | horarioReal | Origem / Destino | origem / destino |
| ETA 2ª COLETA | segundaBipagem | Tipo_Viagem | tipoRota |
| BIPAGEM 2ª COLETA | segundaBipagemReal | SM / Status SM | sm / statusSM |
| Status de execução da carga | status | Posição | posicaoAtual |
| ORIGEM / DESTINO | origem / destino | KM faltante | kmFaltante |
| Tipo_Viagem | tipoRota | Km/H(Média) | kmMedio |
| CPT PROGAMADO / CPT REAL | cpt / cptReal | Velocidade | velocidadeAtual |
| Status emissão | statusEmissao | Pacotes | pacotes |
| | | Status de execução da carga | status |

`finalizada = /conclu|cancel/i.test(status)`. "Sem vínculo no ELOG" em Status SM vira o texto dele mesmo, não erro.

- [ ] **Step 1: Publicar o CSV (com OK do Caio)** das abas `ETA` e `ETD` da "Controle de turno Amazon"; URLs em `OPERACOES.amazon.csv`; conferir linha 1 contra a tabela.
- [ ] **Step 2: Escrever `tests/amazon.test.js`.** Fixture inline com cabeçalhos reais e VRIDs inventados (`VTEST1..4`):
  - ETA com `ETA 2ª COLETA 'NÃO'` e bipagem 09:00 < 10:00 → `'verde'`;
  - ETA com 2ª coleta `'08/12/2026 12:00'` e `BIPAGEM 2ª COLETA` vazia → `'cinza'`/`'Aguardando 2ª coleta'`;
  - ETD com `ETA_Destino 1='08/12/2026 10:00'`, `ETA_Destino 2='08/12/2026 14:00'`, 3 vazio → `etaDestino` = 14:00;
  - Status `'Concluído'` → `finalizada true`;
  - `Pacotes` vazio em todas → `pacotes null`.
- [ ] **Step 3: Rodar** `node tests/amazon.test.js` → falha (módulo inexistente).
- [ ] **Step 4: Implementar `ops/amazon.js`** e incluir o `<script>` (antes de `ops/operacoes.js`).
- [ ] **Step 5: Rodar os 3 testes** → ok; `node --check app.js`.
- [ ] **Step 6: Conferir com a planilha:**
  - o total de VRIDs bate com a planilha;
  - 5 VRIDs batem célula a célula;
  - a coluna de pacotes some se estiver vazia;
  - MELI e Shopee continuam iguais.
- [ ] **Step 7: Commit (local)** e **publicar Fase 3** com OK do Caio (bump `v=67`). Atualizar o `CLAUDE.md` do painel (seção "Fonte de dados": `ops/`, `OPERACOES`, `dhl_op`, testes node) no mesmo commit.
