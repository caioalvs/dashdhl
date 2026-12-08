# Painel multi-operação (MELI · Shopee · Amazon) — design

Data: 08/12/2026 · Aprovado pelo Caio na conversa.

## Objetivo
1. Repaginar o visual do painel (layout "B · faixa amarela").
2. Colocar Shopee e Amazon no painel ao lado do MELI, começando pelas telas ETA e ETD.

## Decisões
| Tema | Decisão |
|---|---|
| Navegação | Seletor **MELI \| Shopee \| Amazon** no topo; as mesmas abas mostram a operação escolhida |
| Visual | Layout B: topo amarelo DHL (logo, seletor, busca) + linha de abas horizontais com contador logo abaixo; **sem menu lateral** |
| Telas Shopee/Amazon (v1) | **Só ETA e ETD** |
| Fonte de dados | CSV publicado na web, só das abas ETA e ETD de cada planilha (mesmo esquema do MELI) |
| Entrega | 3 fases, cada uma testada local e publicada só com OK do Caio |

## 1. Estrutura da tela
- **Topo (amarelo `#FFCC00`)**: logo DHL, título "Torre de Controle", seletor segmentado de operação (selecionado = vermelho `#D40511`, texto branco), busca global à direita.
  - Ponto vermelho no botão de uma operação = ela tem item crítico (ETA atrasado ou ETD "Possível atraso").
- **Linha de abas** (fundo branco, borda inferior): aba ativa com sublinhado vermelho de 3 px; contador vermelho por aba (o mesmo número que os `tab-badge` de hoje).
- **Conteúdo**: largura total. KPIs em faixa, filtros, tabela; mesmos componentes de hoje (multi-select, cabeçalho ordenável, KPI clicável).
- **Celular**: a linha de abas rola na horizontal; o seletor continua no topo. Some a barra inferior de hoje.
- **Abas por operação**:
  - MELI: todas as atuais (Alertas, Gestão, ETA, ETD, Descarga, XPT, Portal, Documentação, Mapa, Relatórios).
  - Shopee: ETA, ETD.
  - Amazon: ETA, ETD.
  - Aba que não existe na operação escolhida fica escondida. Se a aba aberta sumir na troca, cai na ETA.
- **Memória**: operação escolhida salva em `localStorage` (`dhl_op`), junto do `dhl_view` que já existe.
- Modo telão, PDF, compacto e tema escuro continuam funcionando.

## 2. Dados
### Fonte
- Para cada planilha, publicar na web (Arquivo > Compartilhar > Publicar na Web, formato CSV) **só as abas ETA e ETD**:
  - Shopee "Controle de turno Shopee" (`1Dl-Oia…`): abas **ETA-CPT** e **ETD**.
  - Amazon "Controle de turno Amazon" (`1pTZBXp…`): abas **ETA** e **ETD**.
- Publicar = expor publicamente quem tiver o link (igual ao MELI hoje). Confirmar com o Caio na hora de publicar.
- URLs entram num mapa por operação no topo do código, ao lado do `SHEET_CSV` do MELI.

### Leitura pelo nome do cabeçalho
- Shopee/Amazon leem colunas **pelo nome** (`pick(idx, aliases)`), não pela letra. As duas planilhas mudam de letra com frequência (Amazon ETA andou 2 colunas em 12/11).
- Cabeçalho que não for encontrado → coluna fica vazia e aparece aviso na "saúde dos dados", sem quebrar a tela.

### Adaptadores
- Arquivos novos `ops/shopee.js` e `ops/amazon.js`, cada um exporta:
  - `abas`: quais abas a operação tem (`['eta','etd']`).
  - `rotulos`: nome da chave (**LT** na Shopee, **VRID** na Amazon, **Protocolo** no MELI) e colunas que não se aplicam.
  - `mapEta(row)` / `mapEtd(row)`: convertem a linha da planilha no **mesmo formato de objeto** que `mapEtaRow` / `mapEtdRow` do MELI já produzem.
- As telas ETA e ETD (`renderEta`, `renderEtd`, filtros, KPIs) não mudam de regra; passam a receber as linhas da operação ativa.
- O MELI continua com o código atual (enriquecimento pela Base, SM, Links, Origem-destino). Shopee/Amazon **não** passam por esse enriquecimento na v1.

### Regras (iguais às do MELI)
| Tela | Regra |
|---|---|
| ETA | bipagem/chegada real × horário previsto: real < previsto = No prazo; real ≥ previsto = Atrasado; real vazio = Aguardando |
| ETD | km/h médio necessário: ≤46 No prazo · 47–55 Risco · >55 Possível atraso |

Colunas de origem (nomes atuais, confirmar no `MAPA_ESTRUTURA.md` de cada base na implementação):
- **Shopee ETA-CPT**: LT, Horário chegada × ETA programado, Bipagem Real, CPT REAL, Status emissão.
- **Shopee ETD**: LT, CPT/ETD programado, ETD REAL, Status SM, Posição, KM faltante, Km/h médio, Velocidade, Pacotes, Atraso Calculado.
- **Amazon ETA**: VRID, ETA ORIGEM (prevista) × Bipagem Real, CPT PROGAMADO, CPT REAL, Status, Status emissão.
- **Amazon ETD**: VRID, CPT Programado, CPT Real, ETA_Destino 1/2/3, Status SM, Posição, KM faltante, Km/H(Média), Velocidade.
- **Pacotes**: coluna e KPI de pacotes ficam ocultos na operação em que todas as linhas vêm sem pacotes (hoje: ETD Shopee não tem a coluna; ETD Amazon tem a coluna, mas sem fonte).
- **Busca global**: na v1 só no MELI (ela abre o detalhe que depende da Base/SM); escondida em Shopee/Amazon.

## 3. Fases
1. **Layout B + seletor**, só com MELI. Visual muda, números iguais aos de hoje (conferir contagens antes/depois).
2. **Shopee ETA/ETD**: publicar as 2 abas, adaptador, conferir contagens contra a planilha.
3. **Amazon ETA/ETD**: idem.

Cada fase: teste local (`server.py`, navegador interno, desktop e celular) → OK do Caio → commit + push (bump `app.js?v=N`).

## Fora desta versão
Alertas, Gestão, Descarga, XPT, Portal, Documentação, Mapa e Relatórios para Shopee/Amazon. Enriquecimento Shopee/Amazon por Base/SM.

## Riscos
- Mudança de nome de cabeçalho nas planilhas Shopee/Amazon → coluna vazia até ajustar alias (aviso na saúde dos dados).
- Fórmulas com `NOW()` nas planilhas congelam quando ninguém edita (recálculo "Ao alterar"); o painel mostra o que a planilha tem.
- `app.js` já tem 2.200+ linhas: o código novo vai para `ops/*.js` para não crescer mais.
