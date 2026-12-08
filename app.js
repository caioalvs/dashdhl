/* =========================================================================
   Painel de Tracking DHL — lógica principal
   Consome DASHBOARD_DATA (data.js). Em produção, troque a fonte por
   loadFromSheets() (ver bloco no fim do arquivo) sem mudar o resto.
   ========================================================================= */

const PALETTE = {
  yellow: '#FFCC00',
  red:    '#D40511',
  redSoft:'#e23b46',
  green:  '#16a34a',
  amber:  '#e08a00',
  grey:   '#9aa0aa',
  blue:   '#2D3277',
  text:   '#1b1c20',
  dim:    '#6b707b',
  border: '#e3e6ec',
  panel2: '#f5f6f9'
};

/* =========================================================================
   CONFIG DA FONTE DE DADOS
   -------------------------------------------------------------------------
   DATA_SOURCE controla de onde o painel lê:
     'sample' → usa os dados de exemplo do data.js (estado atual / offline)
     'sheets' → puxa os CSVs publicados do Google Sheets (produção)

   PARA LIGAR OS DADOS REAIS (passo a passo no README):
     1) Publique a planilha: Arquivo → Compartilhar → Publicar na web →
        publique CADA aba como CSV e copie a URL de cada uma.
     2) Cole as URLs em SHEET_CSV abaixo (deixe '' nas abas que ainda não tem).
     3) Troque DATA_SOURCE para 'sheets'.
     4) Se algum cabeçalho da sua planilha for diferente, ajuste os "aliases"
        nos mapeadores (mapEtaRow, mapEtdRow, ...) mais abaixo. Não precisa
        mudar mais nada — KPIs, gráficos e filtros continuam iguais.
   ========================================================================= */
const DATA_SOURCE = 'sheets';      // 'sample' | 'sheets'

const SHEET_CSV = {
  eta:      'https://docs.google.com/spreadsheets/d/e/2PACX-1vQIA0s8fgtB3zxdzJ7xPoWoaVgxO0R7IFDwaVqinmhm0AMDWDLhRXwzFHvNlosniSamBgxokptIS2Ic/pub?gid=280511390&single=true&output=csv',
  etd:      'https://docs.google.com/spreadsheets/d/e/2PACX-1vQIA0s8fgtB3zxdzJ7xPoWoaVgxO0R7IFDwaVqinmhm0AMDWDLhRXwzFHvNlosniSamBgxokptIS2Ic/pub?gid=471819294&single=true&output=csv',
  xpt:      'https://docs.google.com/spreadsheets/d/e/2PACX-1vQIA0s8fgtB3zxdzJ7xPoWoaVgxO0R7IFDwaVqinmhm0AMDWDLhRXwzFHvNlosniSamBgxokptIS2Ic/pub?gid=977192473&single=true&output=csv',
  validacao:'https://docs.google.com/spreadsheets/d/e/2PACX-1vQIA0s8fgtB3zxdzJ7xPoWoaVgxO0R7IFDwaVqinmhm0AMDWDLhRXwzFHvNlosniSamBgxokptIS2Ic/pub?gid=217934034&single=true&output=csv',
  sm:       'https://docs.google.com/spreadsheets/d/e/2PACX-1vQIA0s8fgtB3zxdzJ7xPoWoaVgxO0R7IFDwaVqinmhm0AMDWDLhRXwzFHvNlosniSamBgxokptIS2Ic/pub?gid=810330774&single=true&output=csv',  // aba SM: origem/destino (cidade+UF) por protocolo
  ocorrencias:'https://docs.google.com/spreadsheets/d/e/2PACX-1vQIA0s8fgtB3zxdzJ7xPoWoaVgxO0R7IFDwaVqinmhm0AMDWDLhRXwzFHvNlosniSamBgxokptIS2Ic/pub?gid=761153438&single=true&output=csv',  // aba Ocorrências: A=protocolo, O=ocorrência
  base:     'https://docs.google.com/spreadsheets/d/e/2PACX-1vQIA0s8fgtB3zxdzJ7xPoWoaVgxO0R7IFDwaVqinmhm0AMDWDLhRXwzFHvNlosniSamBgxokptIS2Ic/pub?gid=1531998180&single=true&output=csv',  // aba Base (central): B=Rostering ID, AM=Estado, T=Origem ATD
  links:    'https://docs.google.com/spreadsheets/d/e/2PACX-1vQIA0s8fgtB3zxdzJ7xPoWoaVgxO0R7IFDwaVqinmhm0AMDWDLhRXwzFHvNlosniSamBgxokptIS2Ic/pub?gid=1061780119&single=true&output=csv',  // aba Links: A=cidade/nome, B=sigla, G=endereço
  od:       'https://docs.google.com/spreadsheets/d/e/2PACX-1vQIA0s8fgtB3zxdzJ7xPoWoaVgxO0R7IFDwaVqinmhm0AMDWDLhRXwzFHvNlosniSamBgxokptIS2Ic/pub?gid=386959973&single=true&output=csv',  // aba Origem-destino: F=nomenclatura (chave), B/C=sigla/nome origem, D/E=sigla/nome destino
  acompCpt: ''   // (opcional) URL CSV da aba ACOMP CPT
};

// Supabase (histórico de viagens finalizadas). A chave anon é pública por design
// (só leitura, protegida por RLS). Escrita é feita pelo Apps Script (service_role).
const SUPABASE = {
  url:  'https://dvbezzmfnvbpumnwrqhj.supabase.co',
  anon: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR2YmV6em1mbnZicHVtbndycWhqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI4NzI2NzIsImV4cCI6MjA5ODQ0ODY3Mn0.eNVk3yNMdDmxXFKrlNyg7lE7Zi9Cxxu3QWPzcHA_kqs'
};

const AUTO_REFRESH_MIN = 5;        // intervalo de auto-atualização (minutos) no modo 'sheets'

// Estado de filtros por aba (multi-seleção: arrays; search é texto)
const filters = {
  eta: { classe:[], status:[], tipo:[], resp:[], search:'' },
  etd: { banda:[], status:[], tipo:[], destino:[], parados:[], posto:[], search:'' },
  docs:{ tipoDest:[], tipoCpt:[], horaCpt:[] }   // aba Documentação (tabelas por destino / por CPT)
};

// rótulos das faixas de risco da ETD (para o filtro "banda")
const BANDA_LABEL = { verde:'No prazo (≤46)', amarelo:'Risco (47–55)', vermelho:'Possível atraso (>55)' };

let charts = {}; // guarda instâncias Chart.js para destruir/recriar

/* ----------------------------------------------------------------------- */
/* Helpers                                                                  */
/* ----------------------------------------------------------------------- */
const $  = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function fmtDateTime(iso){
  if(!iso) return '—';
  const d = new Date(iso);
  if(isNaN(d)) return '—';
  const dd = String(d.getDate()).padStart(2,'0');
  const mm = String(d.getMonth()+1).padStart(2,'0');
  const hh = String(d.getHours()).padStart(2,'0');
  const mi = String(d.getMinutes()).padStart(2,'0');
  return `${dd}/${mm} ${hh}:${mi}`;
}

function uniqueSorted(arr){
  return [...new Set(arr.filter(v => v !== undefined && v !== null && v !== ''))].sort();
}

function classeBadge(classe, texto){
  const map = { verde:'b-verde', amarelo:'b-amarelo', vermelho:'b-vermelho', cinza:'b-cinza' };
  const cls = map[classe] || 'b-cinza';
  const label = texto || classe || '—';
  return `<span class="badge ${cls}"><span class="badge-dot"></span>${label}</span>`;
}

function statusBadge(status){
  let cls = 'b-cinza';
  if(/andamento/i.test(status)) cls = 'b-amarelo';
  else if(/finaliz/i.test(status)) cls = 'b-verde';
  else if(/cancel/i.test(status)) cls = 'b-vermelho';
  else if(/pendente/i.test(status)) cls = 'b-cinza';
  return `<span class="badge ${cls}"><span class="badge-dot"></span>${status||'—'}</span>`;
}

function escapeHtml(s){
  if(s === null || s === undefined) return '';
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
// Repara "mojibake": texto UTF-8 que em algum ponto foi lido como Latin-1 (ex.: "incompatÃ­vel" → "incompatível")
function fixMojibake(s){
  if(typeof s !== 'string' || (s.indexOf('Ã') < 0 && s.indexOf('Â') < 0 && s.indexOf('â€') < 0)) return s;
  try { return decodeURIComponent(escape(s)); } catch(e){ return s; }
}

/* ----------------------------------------------------------------------- */
/* Multi-select (checkboxes) — componente leve                              */
/* ----------------------------------------------------------------------- */
// Constrói/atualiza um multi-select dentro de .ms[data-tab][data-key]
function buildMultiSelect(container, values){
  const tab = container.dataset.tab, key = container.dataset.key, cap = container.dataset.cap;
  const sel = filters[tab][key]; // array
  // mantém apenas valores ainda existentes
  filters[tab][key] = sel.filter(v => values.includes(v));
  const opts = values.map(v => {
    const checked = filters[tab][key].includes(v) ? 'checked' : '';
    const lbl = (tab==='etd' && key==='banda') ? (BANDA_LABEL[v] || v) : v;
    return `<label class="ms-opt"><input type="checkbox" value="${escapeHtml(v)}" ${checked}><span>${escapeHtml(lbl)}</span></label>`;
  }).join('');
  container.innerHTML = `
    <button class="ms-btn" type="button">
      <span class="ms-cap">${escapeHtml(cap)}</span>
      ${msCountBadge(tab,key)}
      <span class="ms-caret">▾</span>
    </button>
    <div class="ms-pop">
      <div class="ms-tools">
        <button class="ms-all" type="button">Marcar todos</button>
        <button class="ms-clear" type="button">Limpar</button>
      </div>
      ${opts || '<div class="empty-state" style="padding:16px">Sem opções</div>'}
    </div>`;
  // eventos
  const btn = container.querySelector('.ms-btn');
  btn.addEventListener('click', e => { e.stopPropagation(); closeAllMs(container); container.classList.toggle('open'); });
  container.querySelectorAll('.ms-opt input').forEach(inp => {
    inp.addEventListener('change', () => {
      const arr = filters[tab][key];
      if(inp.checked){ if(!arr.includes(inp.value)) arr.push(inp.value); }
      else { const i = arr.indexOf(inp.value); if(i>=0) arr.splice(i,1); }
      onFilterChange(tab);
    });
  });
  container.querySelector('.ms-all').addEventListener('click', e => {
    e.stopPropagation(); filters[tab][key] = [...values]; onFilterChange(tab);
  });
  container.querySelector('.ms-clear').addEventListener('click', e => {
    e.stopPropagation(); filters[tab][key] = []; onFilterChange(tab);
  });
}
function msCountBadge(tab,key){
  const n = filters[tab][key].length;
  return n ? `<span class="ms-count">${n}</span>` : `<span class="ms-cap" style="font-weight:700">Todos</span>`;
}
function closeAllMs(except){ $$('.ms.open').forEach(m => { if(m!==except) m.classList.remove('open'); }); }
// fecha só quando o clique é FORA de qualquer multi-select (clicar dentro não fecha — dá pra marcar vários)
document.addEventListener('click', (e) => { if(!e.target.closest('.ms')) closeAllMs(null); });

// chamado quando qualquer filtro muda → re-render da aba + sincroniza KPIs/badges
function onFilterChange(tab){
  if(tab==='eta'){ refreshEta(); } else if(tab==='docs'){ renderDocs(); } else { refreshEtd(); }
  syncFilterUI(tab);
}
// re-renderiza os multi-selects daquela aba (atualiza contadores) e os KPIs ativos
function syncFilterUI(tab){
  $$(`.ms[data-tab="${tab}"]`).forEach(c => {
    if(c.classList.contains('open')) refreshMsBadge(c);   // aberto: só atualiza o contador (não reconstrói → sem flicker, mantém aberto)
    else rebuildMs(c);
  });
  syncKpiActive(tab);
  saveView();
}
// atualiza o botão do multi-select (legenda + contador) E sincroniza os checkboxes com a seleção
// atual — sem reconstruir a lista (mantém aberto, sem flicker). Essencial p/ "Marcar todos"/"Limpar".
function refreshMsBadge(container){
  const tab = container.dataset.tab, key = container.dataset.key, cap = container.dataset.cap;
  const btn = container.querySelector('.ms-btn'); if(!btn) return;
  btn.innerHTML = `<span class="ms-cap">${escapeHtml(cap)}</span>${msCountBadge(tab,key)}<span class="ms-caret">▾</span>`;
  const arr = filters[tab][key] || [];
  container.querySelectorAll('.ms-opt input').forEach(inp => { inp.checked = arr.includes(inp.value); });
}
function rebuildMs(container){
  const tab = container.dataset.tab, key = container.dataset.key;
  buildMultiSelect(container, currentFilterValues(tab,key));
}
function currentFilterValues(tab,key){
  if(tab==='docs') return _docsMsVals[key] || [];   // calculado no renderDocs
  const data = opRows(tab);
  if(tab==='eta'){
    if(key==='classe') return uniqueSorted(data.map(d=>d.classificacaoTexto));
    if(key==='status') return uniqueSorted(data.map(d=>d.statusK || d.status));
    if(key==='tipo')   return uniqueSorted(data.map(d=>d.tipoRota));
    if(key==='resp')   return uniqueSorted(data.map(d=>d.statusViagem));   // coluna U = status da viagem
  } else {
    if(key==='banda')   return ['verde','amarelo','vermelho'];           // chaves de cor; exibidas via BANDA_LABEL
    if(key==='status')  return uniqueSorted(data.filter(d=>!d.finalizada).map(d=>d.statusSM));
    if(key==='tipo')    return uniqueSorted(data.map(d=>d.tipoRota));
    if(key==='destino') return uniqueSorted(data.filter(d=>!d.finalizada).map(d=>d.destino));
  }
  return [];
}

function initEtaFilters(){
  enrichData();
  $$('.ms[data-tab="eta"]').forEach(c => buildMultiSelect(c, currentFilterValues('eta', c.dataset.key)));
}
function initEtdFilters(){
  enrichData();
  $$('.ms[data-tab="etd"]').forEach(c => buildMultiSelect(c, currentFilterValues('etd', c.dataset.key)));
}

/* ----------------------------------------------------------------------- */
/* Filtragem (arrays: vazio = todos)                                        */
/* ----------------------------------------------------------------------- */
function getEtaFiltered(){
  const f = filters.eta;
  return opRows('eta').filter(d => {
    if(d.ehXpt) return false;   // XPT é operação à parte — vive só na aba XPT
    if(f.classe.length && !f.classe.includes(d.classificacaoTexto)) return false;
    if(f.status.length && !f.status.includes(d.statusK || d.status)) return false;
    if(f.tipo.length   && !f.tipo.includes(d.tipoRota)) return false;
    if(f.resp.length   && !f.resp.includes(d.statusViagem)) return false;
    if(f.search){
      const q = f.search.toLowerCase();
      const hay = `${d.protocolo} ${d.rota} ${d.motorista} ${d.placa} ${d.origem} ${d.destino}`.toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });
}

function getEtdFiltered(){
  const f = filters.etd;
  return opRows('etd').filter(d => {
    if(d.finalizada) return false;   // viagem finalizada na base → não exibe
    if(d.ehXpt) return false;        // XPT é operação à parte — concentrada na aba XPT
    if(f.banda.length   && !f.banda.includes(d.risco)) return false;
    if(f.posto.length   && !d.postoFiscal) return false;
    if(f.status.length  && !f.status.includes(d.statusSM)) return false;
    if(f.tipo.length    && !f.tipo.includes(d.tipoRota)) return false;
    if(f.destino.length && !f.destino.includes(d.destino)) return false;
    if(f.parados.length && !d.parado) return false;
    if(f.search){
      const q = f.search.toLowerCase();
      const hay = `${d.protocolo} ${d.rota} ${d.placa} ${d.posicaoAtual} ${d.sm}`.toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });
}

/* ----------------------------------------------------------------------- */
/* KPIs                                                                     */
/* ----------------------------------------------------------------------- */
/* ----------------------------------------------------------------------- */
/* Enriquecimento: deriva resultado da ETA (F vs G) e faixa da ETD (col Q)  */
/* ----------------------------------------------------------------------- */
// Índice da aba SM: protocolo -> { origem:"Cidade, UF", destino:"Cidade, UF" }
let SM_INDEX = {};
function buildSmIndex(){
  SM_INDEX = {};
  (DASHBOARD_DATA.sm || []).forEach(r => {
    const p = String(r.protocolo || '').trim();
    if(!p) return;
    SM_INDEX[p] = {
      origem:  [r.oCidade, r.oUF].filter(Boolean).join(', '),
      destino: [r.dCidade, r.dUF].filter(Boolean).join(', ')
    };
  });
}

// Índice de Ocorrências: protocolo -> texto da ocorrência (motivo em sistema)
let OCOR_INDEX = {};
// Causa raíz (col Q da aba Ocorrências) por protocolo. A Base (col AQ) parou de ser preenchida,
// então a causa raíz passa a vir daqui, com a Base só como reserva.
let CAUSA_INDEX = {};
// tira o "(Cidade)" da sigla do service center, deixando só a sigla compacta (ex.: "BRXSP10 (Guarulhos Ii)" -> "BRXSP10")
function siglaOnly(s){ return String(s||'').replace(/\s*\(.*?\)\s*/g,' ').trim(); }
function buildOcorIndex(){
  OCOR_INDEX = {}; CAUSA_INDEX = {};
  // causa raíz por protocolo (col Q) — junta as distintas quando a rota tem mais de um registro
  const causas = {};
  (DASHBOARD_DATA.ocorrencias || []).forEach(r => {
    const p = String(r.protocolo || '').trim();
    const c = fixMojibake((r.causaRaiz || '').trim());
    if(!p || !c || /^#n\/?a$/i.test(c)) return;
    (causas[p] = causas[p] || []);
    if(!causas[p].includes(c)) causas[p].push(c);
  });
  Object.keys(causas).forEach(p => { CAUSA_INDEX[p] = causas[p].join(' · '); });
  // 1) agrupa por protocolo -> trecho -> lista de ocorrências (sem repetir o rótulo do trecho)
  const byProto = {};
  (DASHBOARD_DATA.ocorrencias || []).forEach(r => {
    const p = String(r.protocolo || '').trim();
    const o = fixMojibake((r.ocorrencia || '').trim());
    if(!p || !o) return;
    const org = siglaOnly(r.oOrigem), dst = siglaOnly(r.oDestino);
    const trecho = (org || dst) ? `${org||'?'}→${dst||'?'}` : '';
    (byProto[p] = byProto[p] || {});
    (byProto[p][trecho] = byProto[p][trecho] || []);
    if(!byProto[p][trecho].includes(o)) byProto[p][trecho].push(o);
  });
  // 2) monta o texto final: "TRECHO: ocor1, ocor2 · OUTRO TRECHO: ocor3"
  Object.keys(byProto).forEach(p => {
    const trechos = byProto[p];
    OCOR_INDEX[p] = Object.keys(trechos).map(t => {
      const ocs = trechos[t].join(', ');
      return t ? `${t}: ${ocs}` : ocs;
    }).join(' · ');
  });
}

// Índice da aba Base: protocolo (Rostering ID) -> dados centrais (Estado, saída real, causa raiz)
let BASE_INDEX = {};        // por Rostering ID (Protocolo)
let BASE_ROUTE_INDEX = {};  // por Route ID (Travel ID)
function buildBaseIndex(){
  BASE_INDEX = {}; BASE_ROUTE_INDEX = {};
  (DASHBOARD_DATA.base || []).forEach(r => {
    const p = String(r.protocolo || '').trim();
    const rt = String(r.routeId || '').trim();
    if(p && p !== '0') BASE_INDEX[p] = r;
    if(rt && rt !== '0') BASE_ROUTE_INDEX[rt] = r;
  });
}
// "#N/A", vazio ou "0" contam como sem valor
// Acha a linha da Base por QUALQUER chave e diz o tipo: Protocolo (Rostering) ou Travel ID (Route).
// As faixas de numeração não se sobrepõem, então dá pra confiar em qual índice bateu.
function baseForId(id){
  const s = String(id == null ? '' : id).trim();
  if(!s || s === '0') return null;
  if(BASE_INDEX[s])       return { row: BASE_INDEX[s],       tipo: 'Protocolo' };
  if(BASE_ROUTE_INDEX[s]) return { row: BASE_ROUTE_INDEX[s], tipo: 'Travel ID' };
  return null;
}
// Índice da aba Links: sigla do service center -> { nome, endereço, Maps }
let LINK_INDEX = {};
function buildLinkIndex(){
  LINK_INDEX = {};
  (DASHBOARD_DATA.links || []).forEach(r => {
    const s = normKey(r.sigla);
    if(!s) return;
    LINK_INDEX[s] = { nome: r.nome, endereco: r.endereco, maps: r.maps, lat: r.lat, lon: r.lon };
  });
}
function scInfo(sigla){ return LINK_INDEX[normKey(sigla)] || null; }
// String de geocodificação mais precisa p/ uma sigla + coords exatas (se o link tiver).
// 1) coords embutidas no link do Maps  2) endereço escrito (col E)  3) cidade de fallback
function preciseGeo(sigla, sc, fallback){
  const coords = (sc && sc.lat != null && sc.lon != null) ? { lat: sc.lat, lon: sc.lon } : null;
  const addr = (sc && sc.endereco || '').trim();
  let str;
  if(addr)        str = fallback ? `${addr}, ${fallback}` : addr;   // geocodifica o endereço escrito
  else if(coords) str = `SC ${sigla}`;                              // só coords: chave única p/ semear
  else            str = fallback || '';                             // último caso: cidade+UF
  return { str, coords };
}
// Índice Origem-destino: nomenclatura -> { siglas e nomes de origem/destino }
let OD_INDEX = {};
let TIPO_INDEX = {};   // nomenclatura (col H) -> tipo da rota (col I)
function buildOdIndex(){
  OD_INDEX = {}; TIPO_INDEX = {};
  (DASHBOARD_DATA.od || []).forEach(r => {
    const k = normKey(r.nomenclatura);
    if(k) OD_INDEX[k] = r;
    const kh = normKey(r.rotaH);
    if(kh && (r.tipoI||'').trim()) TIPO_INDEX[kh] = r.tipoI.trim();
  });
}

// Ordem de exibição por status da SM — os que já iniciaram aparecem primeiro
function statusRank(s){
  const t = normKey(s);
  if(/desloc/.test(t)) return 0;                    // EM DESLOCAMENTO
  if(/parad/.test(t)) return 1;                     // PARADO
  if(/origem/.test(t)) return 2;                    // NA ORIGEM
  if(/inicio|aguard|ag inicio|inicio viagem/.test(t)) return 3; // AG. INÍCIO VIAGEM
  return 4;                                         // #N/A / demais
}

function enrichData(){
  // Linhas em branco da planilha (sem protocolo e sem rota) não são viagens reais — descarta.
  // Sem isso elas caíam no fallback de km/h (48 = Risco) e viravam destino "—" / ofensor "? → ?".
  DASHBOARD_DATA.etd = (DASHBOARD_DATA.etd || []).filter(d => String(d.protocolo||'').trim() !== '' || String(d.rota||'').trim() !== '');
  DASHBOARD_DATA.eta = (DASHBOARD_DATA.eta || []).filter(d => String(d.protocolo||'').trim() !== '' || String(d.rota||'').trim() !== '');
  buildSmIndex();
  buildOcorIndex();
  buildBaseIndex();
  buildLinkIndex();
  buildOdIndex();
  // ---- ETA: no prazo se G < F ; atrasado se G >= F ; aguardando se G vazio
  DASHBOARD_DATA.eta.forEach(d => {
    // fallback p/ modo sample (sem células posicionais)
    if(d.horarioMax == null && d.etaOrigem)  d.horarioMax  = d.etaOrigem;
    if(d.horarioReal === undefined)          d.horarioReal = d.etaBipagem || null;
    // Enriquece pela BASE: a aba ETA às vezes vem com #N/A (quando a linha só tem Travel ID).
    // Busca na Base por Protocolo OU Travel ID e preenche o que faltar (não fica refém do #N/A).
    const eb = baseForId(d.protocolo);
    if(eb){
      const b = eb.row;
      if(isNA(d.rota))    d.rota    = b.servico || d.rota;
      if(isNA(d.origem))  d.origem  = b.origem  || d.origem;
      if(isNA(d.destino)) d.destino = b.destino || d.destino;
      // horários de chegada na origem: se a aba ETA não trouxe, usa a Base (Origem ETA/ATA)
      if(!d.horarioMax  && b.origemETA) d.horarioMax  = parseDateBR(b.origemETA);
      if(!d.horarioReal && b.origemATA) d.horarioReal = parseDateBR(b.origemATA);
    }
    // limpa "#N/A" das colunas de exibição (mostra vazio em vez do erro)
    ['rota','motorista','placa','origem','destino','status','statusK','statusL','statusViagem','segundaBipagem','segundaBipagemReal'].forEach(k => { if(isNA(d[k])) d[k] = ''; });
    // Coletas: H ("ETA 2ª perna") vira horário quando a rota TEM 2ª coleta ("NÃO" = 1 coleta só).
    // I ("Bipagem ETA 2ª perna") é a bipagem REAL da 2ª (vazio/"NÃO" = ainda não bipou).
    // Regra: a rota só deixa de "aguardar" quando bipou a 1ª E — se tem 2 coletas — também a 2ª.
    classificarEta(d);   // ops/regras.js
    // XPT é operação à parte — marca pra excluir do ETA (fica só na aba XPT)
    d.ehXpt = /xpt/i.test(`${d.rota||''} ${d.tipoRota||''}`);
    // Ocorrência (motivo em sistema) e causa raiz da Base — pra saber o PORQUÊ do atraso
    const pk = String(d.protocolo || '').trim();
    d.ocorrencia = OCOR_INDEX[pk] || '';
    const b = BASE_INDEX[pk];
    d.causaRaiz = CAUSA_INDEX[pk] || fixMojibake(b && b.causaRaiz ? b.causaRaiz.trim() : '');
  });

  // ---- ETD: faixa pela coluna Q (km/h médio necessário), parados (col L) e prioridade
  DASHBOARD_DATA.etd.forEach(d => {
    // fallback p/ modo sample (sem coluna Q)
    if(d.kmMedio == null){
      d.kmMedio = (d.substatus === 'Atrasado') ? 72 : ((d.kmFaltante || 0) > 500 ? 60 : 48);
    }
    classificarEtd(d);   // ops/regras.js (km/h negativo = já atrasado, vai pro topo)

    // fallback de status SM p/ modo sample
    if(d.statusSM == null || d.statusSM === '') d.statusSM = d.statusSM || (d.velocidadeAtual===0 ? 'PARADO' : '');
    // Parado: coluna L (status SM) indica parado
    d.parado = /parad/i.test(d.statusSM || '');
    // Finalizada: viagem concluída na base (não exibir)
    d.finalizada = /finaliz/i.test(d.statusSM || '');
    // Posto fiscal: U = situação ("Rota sem excepcionalidade" = não precisa); V = km até o posto (tem fórmula em todas)
    const sitU = (d.postoU || '').trim();
    d.postoSituacao = sitU;
    d.postoKm = parseNum(d.postoV);
    d.postoFiscal = sitU !== '' && !/sem excepcional/i.test(sitU) && !/^#n\/?a$/i.test(sitU);
    // XPT é operação à parte — SEMPRE isolada (nunca entra em SLA/KPIs do Line Haul)
    d.ehXpt = /xpt/i.test(`${d.rota||''} ${d.tipoRota||''}`);
    // Não prioritária: XPT e reversas. (reversa COM pacotes é repromovida depois de ler a Base)
    d.naoPrioritaria = d.ehXpt || /rev|revers/i.test(`${d.rota||''} ${d.tipoRota||''}`);
    // Ordem de status SM (já iniciados primeiro)
    d.statusRank = statusRank(d.statusSM);

    // Origem/Destino reais vêm da aba SM (cidade+UF). A coluna O do ETD é o sinal de GPS.
    const pkey = String(d.protocolo || '').trim();
    const sm = SM_INDEX[pkey];
    d.origemGeo  = (sm && sm.origem)  ? sm.origem  : d.origem;
    d.destinoGeo = (sm && sm.destino) ? sm.destino : d.destino;
    if(sm && sm.destino) d.destino = sm.destino;   // exibição e filtro de destino
    if(sm && sm.origem)  d.origem  = sm.origem;
    // Ocorrência (motivo em sistema) ligada pelo protocolo
    d.ocorrencia = OCOR_INDEX[pkey] || '';

    // Base (fonte central): o Estado define se a rota REALMENTE iniciou.
    // Liga por protocolo = Rostering ID. Corrige o falso "parado" de rotas que nem saíram.
    const base = BASE_INDEX[pkey];
    if(base){
      const est = (base.estado || '').trim().toLowerCase();
      d.baseEstado = base.estado || '';
      d.baseSub    = base.substatus || '';
      d.causaRaiz  = CAUSA_INDEX[pkey] || fixMojibake((base.causaRaiz || '').trim());
      d.origemATD  = (base.origemATD || '').trim();
      d.routeId    = base.routeId || '';
      d.naoIniciada = (est === 'pendente');
      d.cancelada   = (est === 'cancelado');
      // Base é a fonte central: o status dela MANDA sobre o da SM.
      if(est === 'finalizado' || est === 'cancelado'){
        d.finalizada = true;                 // Base concluiu/cancelou → oculta
      } else if(est === 'em andamento' || est === 'pendente'){
        d.finalizada = false;                // Base diz que ainda está ativa/aguardando → MOSTRA,
                                             // mesmo se a SM finalizou antes (divergência: corre p/ ajustar)
      }
      if(d.naoIniciada){
        d.parado = false;                 // não saiu da origem → não é "parado em viagem"
        d.risco = 'cinza';
        d.riscoTexto = 'Aguardando início';
      }
      // Divergência: a SM já baixou (FINALIZADO) mas a Base ainda diz Em andamento. Mantém
      // visível pra reconciliar, mas SEM risco — o km médio vira cálculo velho (a rota já parou).
      d.divergenciaSM = (est === 'em andamento' && /finaliz/i.test(d.statusSM || ''));
      if(d.divergenciaSM){
        d.parado = false;
        d.risco = 'diverg';
        d.riscoTexto = 'SM baixou · Base em viagem';
      }
    }

    // Pacotes da Base (col AK) é a fonte boa — usado pra ordenar as reversas (com pacote primeiro).
    // Reversas ficam agrupadas na tabela delas (não viram prioritárias). XPT segue isolado.
    const basePac = (base && base.pacotes != null) ? base.pacotes : null;
    if(basePac != null && basePac > 0) d.pacotes = basePac;   // não zera ativas

    // Cancelamento/Infrutífera pode ser preenchido na SM (col L) ANTES de a Base atualizar o Estado.
    // Nesse caso vale a SM: a rota sai da operação (Cancelado nunca aparece nas tabelas).
    if(/cancel|infrut/i.test(d.statusSM || '')){ d.finalizada = true; d.canceladaSM = true; }

    // CPT (col D): se já passou do CPT e a rota NÃO saiu, é acionável — ou atraso de
    // carregamento (ver ocorrência), ou cancel/infrutífera ainda não refletido no Estado (ver SM).
    d.cptEstourou = false;
    if(d.cpt && !d.finalizada){
      const partiu = !!(d.origemATD && String(d.origemATD).trim())
                     || /andamento|finaliz/i.test(d.baseEstado || '');
      if(!partiu && new Date(d.cpt) < new Date()) d.cptEstourou = true;
    }

    // Pré check-in destino (o GPS registrou a chegada no cliente). Se chegou ANTES do prazo
    // previsto (ETD col F, ou Base col Y de fallback), a rota chegou no prazo mesmo constando
    // atraso — então NÃO precisa de ocorrência.
    d.preCheckDestino = base ? (base.preCheckDestino || '') : '';
    d.origemETA = base ? (base.origemETA || '') : '';   // P = ETA na origem (chegar pra carregar)
    const prazoChegada = d.etaDestino || (base && base.destinoETA ? parseDateBR(base.destinoETA) : null);
    const preCheckDt   = parseDateBR(d.preCheckDestino);
    d.preCheckNoPrazo  = !!(preCheckDt && prazoChegada && new Date(preCheckDt) < new Date(prazoChegada));
    // Já passou do prazo de chegada no cliente (e não há pré check-in provando que chegou)?
    const venceuPrazo = !!(prazoChegada && new Date(prazoChegada) < new Date());
    // "Consta atraso": possível atraso (faixa vermelha), substatus = Atrasado, OU
    // parado E já venceu o prazo. Parado dentro do prazo = ainda no prazo, NÃO conta.
    const constaAtraso = d.risco === 'vermelho' || /atrasad/i.test(d.substatus || '') || (d.parado && venceuPrazo);
    // Precisa de ocorrência: consta atraso, SEM ocorrência lançada, e o pré check-in NÃO salvou
    d.precisaOcorrencia = constaAtraso && isNA(d.ocorrencia) && isNA(d.causaRaiz) && !d.preCheckNoPrazo && !d.finalizada && !d.naoIniciada && !d.ehXpt;

    // Origem-destino: pela NOMENCLATURA (col F da aba) descobre as siglas/nomes;
    // a sigla puxa o endereço do service center na aba Links.
    const od = OD_INDEX[normKey(d.rota)];
    if(od){
      d.odOrigemSigla = od.oSigla || '';
      d.odOrigemNome  = od.oNome || '';
      d.odDestinoSigla = od.dSigla || '';
      d.odDestinoNome  = od.dNome || '';
      // guarda o nome amigável p/ exibição (popup do mapa)
      d.origemDisplay  = d.odOrigemNome || d.origemDisplay || d.origem;
      d.destinoDisplay = d.odDestinoNome || d.destinoDisplay || d.destino;
      const lo = scInfo(od.oSigla), ld = scInfo(od.dSigla);
      if(lo){
        d.origemEndereco = lo.endereco || '';
        d.origemMaps     = lo.maps || '';
        const g = preciseGeo(od.oSigla, lo, d.origemGeo);  // localização precisa do service center
        if(g.str){ d.origemGeo = g.str; if(g.coords) DIST.seed(g.str, g.coords); }
      }
      if(ld){
        d.destinoEndereco = ld.endereco || '';
        d.destinoMaps     = ld.maps || '';
        const g = preciseGeo(od.dSigla, ld, d.destinoGeo);
        if(g.str){ d.destinoGeo = g.str; if(g.coords) DIST.seed(g.str, g.coords); }
      }
    }
  });
}

function renderEtaKpis(rows){
  $('#eta-kpi-total').textContent     = rows.length;
  const noprazo    = rows.filter(d => d.classificacao === 'verde').length;
  const atraso     = rows.filter(d => d.classificacao === 'vermelho').length;
  const aguardando = rows.filter(d => d.classificacao === 'cinza').length;
  $('#eta-kpi-noprazo').textContent    = noprazo;
  $('#eta-kpi-atraso').textContent     = atraso;
  $('#eta-kpi-aguardando').textContent = aguardando;
  const jaChegaram = noprazo + atraso;
  const pct = jaChegaram ? Math.round(noprazo / jaChegaram * 100) : 0;
  $('#eta-kpi-noprazo-pct').textContent = `${pct}% das que já chegaram`;
  $('#eta-kpi-pont').textContent = jaChegaram ? `${pct}%` : '—';
  // atraso médio (min) entre as atrasadas
  const atrasos = rows.filter(d => d.atrasoMin != null).map(d => d.atrasoMin);
  const media = atrasos.length ? Math.round(atrasos.reduce((s,v)=>s+v,0)/atrasos.length) : null;
  $('#eta-kpi-atrasomed').textContent = media != null ? `${media} min` : '—';

  // leitura rápida (aside do gráfico)
  $('#eta-readout').innerHTML = `
    <div class="ca-row"><span class="ca-dot" style="background:var(--green)"></span><div><b>${noprazo}</b> no prazo</div></div>
    <div class="ca-row"><span class="ca-dot" style="background:var(--red)"></span><div><b>${atraso}</b> atrasadas${media!=null?` · média ${media} min`:''}</div></div>
    <div class="ca-row"><span class="ca-dot" style="background:var(--grey)"></span><div><b>${aguardando}</b> aguardando chegada</div></div>`;
}

function renderEtdKpis(rows){
  $('#etd-kpi-total').textContent = rows.length;
  const prio    = rows.filter(d => !d.naoPrioritaria);
  const noprazo = prio.filter(d => d.risco === 'verde' && !d.naoIniciada).length;
  const risco   = prio.filter(d => d.risco === 'amarelo' && !d.naoIniciada).length;
  const atraso  = prio.filter(d => d.risco === 'vermelho' && !d.naoIniciada).length;
  const aguard  = prio.filter(d => d.naoIniciada).length;  // Base: Pendente (não saiu)
  const parados = rows.filter(d => d.parado).length;       // coluna L (status SM)
  const posto   = rows.filter(d => d.postoFiscal).length;  // colunas U/V
  const pacotes = rows.reduce((s,d) => s + (d.pacotes || 0), 0);
  $('#etd-kpi-noprazo').textContent = noprazo;
  $('#etd-kpi-risco').textContent   = risco;
  $('#etd-kpi-atraso').textContent  = atraso;
  $('#etd-kpi-parados').textContent = parados;
  $('#etd-kpi-posto').textContent   = posto;
  $('#etd-kpi-pacotes').textContent = pacotes.toLocaleString('pt-BR');
  // operação sem coluna de pacotes preenchida: esconde o KPI (em vez de mostrar 0)
  const kPac = $('#etd-kpi-pacotes') && $('#etd-kpi-pacotes').closest('.kpi-card');
  if(kPac) kPac.hidden = OP_ATIVA !== 'meli' && !rows.some(d => d.pacotes != null);

  const naoPrio = rows.length - prio.length;
  $('#etd-readout').innerHTML = `
    <div class="ca-row"><span class="ca-dot" style="background:var(--green)"></span><div><b>${noprazo}</b> no prazo (≤46 km/h)</div></div>
    <div class="ca-row"><span class="ca-dot" style="background:var(--amber)"></span><div><b>${risco}</b> em risco (47–55)</div></div>
    <div class="ca-row"><span class="ca-dot" style="background:var(--red)"></span><div><b>${atraso}</b> possível atraso (&gt;55 ou negativo)</div></div>
    <div class="ca-row"><span class="ca-dot" style="background:var(--amber)"></span><div><b>${parados}</b> parados</div></div>
    <div class="ca-row"><span class="ca-dot" style="background:var(--grey)"></span><div><b>${aguard}</b> aguardando início (não saíram)</div></div>
    <div class="ca-row"><span class="ca-dot" style="background:var(--grey)"></span><div><b>${naoPrio}</b> não prioritárias</div></div>`;
}

/* ----------------------------------------------------------------------- */
/* Tabelas                                                                  */
/* ----------------------------------------------------------------------- */
// célula da 2ª bipagem (col H): mostra horário se for data, senão o texto; "—" se vazio
function segBipTxt(v){
  if(!v || !String(v).trim()) return '<span class="ocor-empty">—</span>';
  const p = parseDateBR(v);
  return p ? fmtDateTime(p) : escapeHtml(v);
}
function renderEtaTable(rows){
  const tb = $('#eta-tbody');
  if(!rows.length){
    tb.innerHTML = `<tr><td colspan="12"><div class="empty-state">Nenhuma rota corresponde aos filtros.</div></td></tr>`;
  } else {
    const ord = { vermelho:0, cinza:1, verde:2 };  // críticos (atrasados) no topo
    rows = [...rows].sort((a,b) => (ord[a.classificacao]??3) - (ord[b.classificacao]??3));
    tb.innerHTML = rows.map(d => `
      <tr class="${d.classificacao==='vermelho'?'crit':''}">
        ${protoTd(d.protocolo)}
        <td class="mono">${escapeHtml(d.rota)}</td>
        <td>${escapeHtml(d.motorista)}</td>
        <td class="mono">${escapeHtml(d.placa)}</td>
        <td>${fmtDateTime(d.horarioMax)}</td>
        <td>${fmtDateTime(d.horarioReal)}</td>
        <td>${segBipTxt(d.segundaBipagem)}</td>
        <td>${classeBadge(d.classificacao, d.classificacaoTexto)}</td>
        <td>${escapeHtml(d.statusK || d.status || '—')}</td>
        <td>${escapeHtml(d.statusL || '—')}</td>
        <td><span class="resp-pill">${escapeHtml(d.statusViagem||'—')}</span></td>
        <td class="ocor">${motivoInner(d)}</td>
      </tr>`).join('');
  }
  $('#eta-count').textContent = rows.length;
}

// Barra de progresso por protocolo: % concluída = (distância total N→O − km faltante) / total
const FILL = { verde:'f-verde', amarelo:'f-amarelo', vermelho:'f-vermelho', cinza:'f-cinza' };
function progressCell(d){
  if(d.kmFaltante == null) return `<span class="bm-pct dim">—</span>`;
  const o = d.origemGeo || d.origem, dst = d.destinoGeo || d.destino;
  const total = DIST.get(o, dst);
  if(total && total > 0){
    const pct = Math.max(0, Math.min(100, Math.round((total - d.kmFaltante) / total * 100)));
    return `
      <div class="bar-mini" title="${escapeHtml(o||'?')} → ${escapeHtml(dst||'?')} · ${total} km totais (faltam ${d.kmFaltante})">
        <div class="bm-track"><div class="bm-fill ${FILL[d.risco]||'f-cinza'}" style="width:${pct}%"></div></div>
        <span class="bm-pct">${pct}%</span>
      </div>`;
  }
  // ainda não resolveu a distância → enfileira e mostra estado "calculando"
  const st = DIST.statusOf(o, dst);
  if(st !== 'fail') DIST.enqueue(o, dst);
  if(st === 'fail'){
    return `<div class="bar-mini" title="Não foi possível geocodificar ${escapeHtml(o||'?')} → ${escapeHtml(dst||'?')}"><div class="bm-track"><div class="bm-fill f-cinza" style="width:0%"></div></div><span class="bm-pct dim">s/ rota</span></div>`;
  }
  return `<div class="bar-mini"><div class="bm-track pending"><div class="bm-fill"></div></div><span class="bm-pct dim">…</span></div>`;
}

// Tabelas: 3 prioritárias por faixa (Q) + 1 de não prioritárias (XPT/REV)
function renderEtdTables(rows){
  // XPT já sai no getEtdFiltered — aqui é tudo Line Haul
  const prioAll = rows.filter(d => !d.naoPrioritaria && !d.naoIniciada);
  const diverg  = prioAll.filter(d =>  d.divergenciaSM);   // SM baixou, Base ainda em viagem
  const prio    = prioAll.filter(d => !d.divergenciaSM);
  const aguard = rows.filter(d => !d.naoPrioritaria &&  d.naoIniciada);
  const nao    = rows.filter(d =>  d.naoPrioritaria);
  const groups = { verde:[], amarelo:[], vermelho:[] };
  prio.forEach(d => { if(groups[d.risco]) groups[d.risco].push(d); });
  fillEtdTable('verde',    groups.verde);
  fillEtdTable('amarelo',  groups.amarelo);
  fillEtdTable('vermelho', groups.vermelho);
  fillEtdDivergencia(diverg);
  fillEtdAguardando(aguard);
  fillEtdNaoPrio(nao);
  fillEtdPosto(rows.filter(d => d.postoFiscal && !d.naoIniciada));
  $('#etd-count').textContent = rows.length;
}
// XPT — operação à parte (mesma estrutura das não prioritárias)
function fillEtdXpt(rows){
  const c = $('#etd-cnt-xpt'); if(c) c.textContent = rows.length;
  const tb = $('#etd-tbody-xpt'); if(!tb) return;
  if(!rows.length){ tb.innerHTML = `<tr><td colspan="12"><div class="empty-state">Nenhuma rota XPT no momento.</div></td></tr>`; return; }
  tb.innerHTML = rows.map(d => `
    <tr>
      ${protoTd(d.protocolo)}
      <td class="mono">${escapeHtml(d.rota)}</td>
      <td class="mono">${escapeHtml(d.placa)}</td>
      <td>${escapeHtml(d.destino||'—')}</td>
      <td>${fmtDateTime(d.etaDestino)}</td>
      <td class="num">${d.kmFaltante!=null ? d.kmFaltante+' km' : '—'}</td>
      <td class="num">${d.deslocHora!=null ? d.deslocHora+' km' : '—'}</td>
      <td class="num">${d.velocidadeAtual!=null ? d.velocidadeAtual+' km/h' : '—'}</td>
      <td>${escapeHtml(d.statusSM||'—')}</td>
      <td class="num">${d.pacotes!=null ? d.pacotes.toLocaleString('pt-BR') : '—'}</td>
      ${docCell(d)}
      ${ocorCell(d)}
    </tr>`).join('');
}
function fillEtdAguardando(rows){
  const c = $('#etd-cnt-aguard'); if(c) c.textContent = rows.length;
  const tb = $('#etd-tbody-aguard'); if(!tb) return;
  if(!rows.length){
    tb.innerHTML = `<tr><td colspan="12"><div class="empty-state">Nenhuma rota aguardando início.</div></td></tr>`;
    return;
  }
  // CPT estourado primeiro (o carro já deveria ter saído)
  rows = [...rows].sort((a,b) => (b.cptEstourou?1:0) - (a.cptEstourou?1:0));
  tb.innerHTML = rows.map(d => {
    const cptTxt = d.cpt ? fmtDateTime(d.cpt) : '—';
    const cptCell = d.cptEstourou
      ? `<td><span class="ocor-alert" title="Passou do CPT e não saiu — verificar carregamento ou cancelamento/infrutífera">${cptTxt} ⚠</span></td>`
      : `<td>${cptTxt}</td>`;
    return `
    <tr class="${d.cptEstourou?'crit':''}">
      ${protoTd(d.protocolo)}
      <td class="mono">${escapeHtml(d.rota)}</td>
      <td class="mono">${escapeHtml(d.placa)}</td>
      <td>${escapeHtml(d.destino||'—')}</td>
      ${cptCell}
      <td>${fmtDateTime(d.etaDestino)||'—'}</td>
      <td><span class="ocor-info">${escapeHtml(d.baseEstado||'Pendente')}</span></td>
      <td>${escapeHtml(d.statusSM||'—')}</td>
      <td class="mono">${escapeHtml(d.sm||'—')}</td>
      ${paradaCell(d)}
      ${ocorCell(d)}
      <td class="num">${d.pacotes!=null ? d.pacotes.toLocaleString('pt-BR') : '—'}</td>
    </tr>`; }).join('');
}

// Divergência SM × Base: SM baixou (FINALIZADO) mas a Base ainda está Em andamento.
// Visível pra reconciliar, estado neutro — não conta como risco em nenhum indicador.
function fillEtdDivergencia(rows){
  const c = $('#etd-cnt-diverg'); if(c) c.textContent = rows.length;
  const tb = $('#etd-tbody-diverg'); if(!tb) return;
  if(!rows.length){
    tb.innerHTML = `<tr><td colspan="9"><div class="empty-state">Nenhuma divergência SM × Base.</div></td></tr>`;
    return;
  }
  tb.innerHTML = rows.map(d => `
    <tr>
      ${protoTd(d.protocolo)}
      <td class="mono">${escapeHtml(d.rota)}</td>
      <td class="mono">${escapeHtml(d.placa)}</td>
      <td>${escapeHtml(d.destino||'—')}</td>
      <td>${fmtDateTime(d.etaDestino)||'—'}</td>
      <td><span class="ocor-info">${escapeHtml(d.baseEstado||'—')}</span></td>
      <td><span class="ocor-info">${escapeHtml(d.statusSM||'—')}</span></td>
      ${ocorCell(d)}
      <td class="num">${d.pacotes!=null ? d.pacotes.toLocaleString('pt-BR') : '—'}</td>
    </tr>`).join('');
}
// Tabela de Posto Fiscal — veículos com excepcionalidade a acompanhar (coluna U), km até o posto (coluna V)
function fillEtdPosto(rows){
  $('#etd-cnt-posto').textContent = rows.length;
  const tb = $('#etd-tbody-posto');
  if(!rows.length){
    tb.innerHTML = `<tr><td colspan="10"><div class="empty-state">Nenhum veículo com excepcionalidade de posto fiscal.</div></td></tr>`;
    return;
  }
  rows.sort((a,b) => (a.postoKm==null?1e9:a.postoKm) - (b.postoKm==null?1e9:b.postoKm));  // mais próximos do posto primeiro
  tb.innerHTML = rows.map(d => `
    <tr class="${d.risco==='vermelho'?'crit':''}">
      ${protoTd(d.protocolo)}
      <td class="mono">${escapeHtml(d.rota)}</td>
      <td class="mono">${escapeHtml(d.placa)}</td>
      <td>${escapeHtml(d.destino||'—')}</td>
      <td>${progressCell(d)}</td>
      <td class="num">${d.kmFaltante!=null ? d.kmFaltante+' km' : '—'}</td>
      <td class="num"><b>${d.kmMedio!=null ? d.kmMedio+' km/h' : '—'}</b></td>
      <td><span class="ocor-info">${escapeHtml(d.postoSituacao||'—')}</span></td>
      <td class="num"><b>${d.postoKm!=null ? d.postoKm+' km' : '—'}</b></td>
      <td>${escapeHtml(d.statusSM||'—')}</td>
    </tr>`).join('');
}

function fillEtdTable(key, rows){
  $('#etd-cnt-'+key).textContent = rows.length;
  const tb = $('#etd-tbody-'+key);
  if(!rows.length){
    tb.innerHTML = `<tr><td colspan="16"><div class="empty-state">Nenhuma rota nesta faixa.</div></td></tr>`;
    return;
  }
  // km/h negativo (cálculo estourou) no topo; depois já iniciados; depois maior km/h necessário
  rows.sort((a,b) => (b.kmNegativo?1:0) - (a.kmNegativo?1:0) || (a.statusRank - b.statusRank) || ((b.kmMedio||0) - (a.kmMedio||0)));
  tb.innerHTML = rows.map(d => `
    <tr class="${d.risco==='vermelho'?'crit':''}">
      ${protoTd(d.protocolo)}
      <td class="mono">${escapeHtml(d.rota)}</td>
      <td class="mono">${escapeHtml(d.placa)}</td>
      <td>${escapeHtml(d.destino||'—')}</td>
      <td>${fmtDateTime(d.etaDestino)}</td>
      <td>${progressCell(d)}</td>
      <td class="num">${d.kmFaltante!=null ? d.kmFaltante+' km' : '—'}</td>
      <td class="num">${d.kmNegativo ? `<b class="ocor-alert" title="Cálculo estourou — já passou do prazo e atrasando">${d.kmMedio} km/h ⚠</b>` : `<b>${d.kmMedio!=null ? d.kmMedio+' km/h' : '—'}</b>`}</td>
      <td class="num">${d.deslocHora!=null ? d.deslocHora+' km' : '—'}</td>
      <td class="num">${d.velocidadeAtual!=null ? d.velocidadeAtual+' km/h' : '—'}</td>
      <td>${escapeHtml(d.statusSM||'—')}</td>
      <td class="mono">${escapeHtml(d.sm||'—')}</td>
      ${paradaCell(d)}
      <td class="num">${d.pacotes!=null ? d.pacotes.toLocaleString('pt-BR') : '—'}</td>
      ${docCell(d)}
      ${ocorCell(d)}
    </tr>`).join('');
}
// célula do horário de parado (coluna X) — destaca (âmbar) quando o veículo está parado
function paradaCell(d){
  const h = (d.paradaHora||'').trim();
  if(!h) return '<td><span class="ocor-empty">—</span></td>';
  return d.parado
    ? `<td><span class="badge b-amarelo"><span class="badge-dot"></span>${escapeHtml(h)}</span></td>`
    : `<td>${escapeHtml(h)}</td>`;
}

// célula de documentos (coluna W = DOCS): verde se enviado/ok, neutro caso contrário
function docCell(d){
  const v = (d.docs||'').trim();
  if(!v) return `<td><span class="ocor-empty">—</span></td>`;
  const ok = /enviad|ok|conclu|valid/i.test(v);
  return `<td><span class="doc-badge ${ok?'doc-ok':'doc-pend'}">${escapeHtml(v)}</span></td>`;
}

// célula de identificação nas abas AO VIVO (sempre protocolo/rostering) com selo
function protoTd(proto){
  const p = String(proto||'').trim();
  if(!p || p === '0') return `<td><span class="ocor-empty">—</span></td>`;
  // Shopee/Amazon: a etiqueta é o nome da chave da operação (LT / VRID)
  if(OP_ATIVA !== 'meli') return `<td><span class="mono">${escapeHtml(p)}</span> <span class="id-tag id-proto">${escapeHtml(OPERACOES[OP_ATIVA].chave)}</span></td>`;
  // Descobre o tipo pela Base: Protocolo (Rostering) ou Travel ID (Route). Default = Protocolo.
  const info = baseForId(p);
  const tipo = info ? info.tipo : 'Protocolo';
  const cls  = tipo === 'Travel ID' ? 'id-travel' : 'id-proto';
  return `<td><span class="mono">${escapeHtml(p)}</span> <span class="id-tag ${cls}">${tipo}</span></td>`;
}
// conteúdo do motivo (ocorrência + causa raiz da Base); vermelho se atrasado/possível atraso
function motivoInner(d){
  const parts = [];
  if(d.ocorrencia) parts.push(d.ocorrencia);
  if(d.causaRaiz)  parts.push('Causa: ' + d.causaRaiz);
  if(!parts.length) return `<span class="ocor-empty">—</span>`;
  const crit = d.classificacao === 'vermelho' || d.risco === 'vermelho';
  const txt = parts.join(' · ');
  return `<span class="${crit?'ocor-alert':'ocor-info'}" title="${escapeHtml(txt)}">${escapeHtml(txt)}</span>`;
}

// célula de ocorrência (motivo em sistema); destaca em vermelho se a rota é possível atraso
function ocorCell(d){
  if(!d.ocorrencia) return `<td class="ocor"><span class="ocor-empty">—</span></td>`;
  const cls = d.risco === 'vermelho' ? 'ocor-alert' : 'ocor-info';
  return `<td class="ocor"><span class="${cls}" title="${escapeHtml(d.ocorrencia)}">${escapeHtml(d.ocorrencia)}</span></td>`;
}

function fillEtdNaoPrio(rows){
  $('#etd-cnt-nao').textContent = rows.length;
  const tb = $('#etd-tbody-nao');
  if(!rows.length){
    tb.innerHTML = `<tr><td colspan="14"><div class="empty-state">Nenhuma reversa no momento.</div></td></tr>`;
    return;
  }
  // reversas COM pacote primeiro (prioridade dentro do grupo), depois por qtd de pacotes
  rows = [...rows].sort((a,b) => ((b.pacotes||0)>0?1:0) - ((a.pacotes||0)>0?1:0) || (b.pacotes||0) - (a.pacotes||0));
  tb.innerHTML = rows.map(d => `
    <tr class="${(d.pacotes||0)>0?'row-pac':''}">
      ${protoTd(d.protocolo)}
      <td class="mono">${escapeHtml(d.rota)}</td>
      <td class="mono">${escapeHtml(d.placa)}</td>
      <td>${escapeHtml(d.destino||'—')}</td>
      <td>${fmtDateTime(d.etaDestino)}</td>
      <td class="num">${d.kmFaltante!=null ? d.kmFaltante+' km' : '—'}</td>
      <td class="num">${d.deslocHora!=null ? d.deslocHora+' km' : '—'}</td>
      <td class="num">${d.velocidadeAtual!=null ? d.velocidadeAtual+' km/h' : '—'}</td>
      <td>${escapeHtml(d.statusSM||'—')}</td>
      <td class="mono">${escapeHtml(d.sm||'—')}</td>
      ${paradaCell(d)}
      <td class="num">${d.pacotes!=null ? d.pacotes.toLocaleString('pt-BR') : '—'}</td>
      ${docCell(d)}
      ${ocorCell(d)}
    </tr>`).join('');
}

let _xptSearch = '', _xptStatus = '', _xptLast = [];
// popula um <select> com os valores + opção "Todos" (reutilizável nas abas)
function _fillSelect(sel, values, cur, allLabel){
  const el = document.querySelector(sel); if(!el) return;
  el.innerHTML = `<option value="">${allLabel||'Todos'}</option>` + values.map(v => `<option value="${escapeHtml(v)}"${v===cur?' selected':''}>${escapeHtml(v)}</option>`).join('');
}
function xptBipOk(d){ return d.bipagemCPT && d.etaOrigem && new Date(d.bipagemCPT) <= new Date(d.etaOrigem); }
function renderXptTable(){
  let rows = DASHBOARD_DATA.xpt;
  const stats = uniqueSorted((DASHBOARD_DATA.xpt||[]).map(d=>String(d.status||'').trim()).filter(Boolean));
  if(_xptStatus && !stats.includes(_xptStatus)) _xptStatus = '';
  _fillSelect('#xpt-status', stats, _xptStatus, 'Todos os status');
  const q = _xptSearch.trim().toLowerCase();
  if(q) rows = rows.filter(d => `${d.protocolo} ${d.rota} ${d.placa} ${d.motorista}`.toLowerCase().includes(q));
  if(_xptStatus) rows = rows.filter(d => String(d.status||'').trim() === _xptStatus);
  _xptLast = rows;
  const docPend = d => !/enviad|ok|conclu/i.test(d.doc||'');
  $('#xpt-kpi-total').textContent = rows.length;
  $('#xpt-kpi-bip').textContent = rows.filter(xptBipOk).length;
  $('#xpt-kpi-fin').textContent = rows.filter(d=>/finaliz/i.test(d.status)).length;
  $('#xpt-kpi-doc').textContent = rows.filter(docPend).length;
  const _xTot=rows.length, _xBip=rows.filter(xptBipOk).length, _xDoc=rows.filter(docPend).length;
  setRibbon('xpt', _xDoc>0?'vermelho':(_xBip<_xTot?'amarelo':'verde'),
    _xDoc>0?`<span class="hl-strong">${_xDoc}</span> com DOC pendente`:(_xTot?'Checkpoints em dia':'Sem checkpoints'),
    segBar([{n:_xBip,color:'var(--green)'},{n:_xTot-_xBip,color:'var(--grey)'}]),
    statItem('var(--green)','Bipou no prazo',_xBip)+statItem('var(--red)','DOC pendente',_xDoc)+statItem('var(--grey)','Total',_xTot));
  const cnt = $('#xpt-count'); if(cnt) cnt.textContent = rows.length;
  const tb = $('#xpt-tbody');
  if(tb) tb.innerHTML = rows.length ? rows.map(d=>{
    const ok = xptBipOk(d);
    const bip = d.bipagemCPT ? `<span class="badge ${ok?'b-verde':'b-vermelho'}"><span class="badge-dot"></span>${fmtDateTime(d.bipagemCPT)}</span>` : '<span class="ocor-empty">não bipado</span>';
    const doc = (d.doc||'').trim();
    const docB = doc ? `<span class="doc-badge ${/enviad|ok|conclu/i.test(doc)?'doc-ok':'doc-pend'}">${escapeHtml(doc)}</span>` : '<span class="ocor-empty">—</span>';
    return `<tr class="${ok===false&&d.bipagemCPT?'crit':''}">
      ${protoTd(d.protocolo)}
      <td class="mono">${escapeHtml(d.rota)}</td>
      <td class="mono">${escapeHtml(d.placa)}</td>
      <td>${escapeHtml(d.motorista||'—')}</td>
      <td>${fmtDateTime(d.etaOrigem)||'—'}</td>
      <td>${bip}</td>
      <td>${statusBadge(d.status)}</td>
      <td class="num">${d.pacotes!=null?d.pacotes.toLocaleString('pt-BR'):'—'}</td>
      <td>${docB}</td>
    </tr>`;
  }).join('') : `<tr><td colspan="9"><div class="empty-state">Nenhum checkpoint corresponde à busca.</div></td></tr>`;
}

let _valFilter = 'all', _valSearch = '', _valLast = [];
const valIsRec = d => /recus/i.test(d.statusPortal||'');
const valHasDiv = d => (d.divergencia||'').trim() !== '';
function renderValTable(){
  const all = DASHBOARD_DATA.validacao || [];
  const corretos = all.filter(d => !valHasDiv(d) && !valIsRec(d));
  const divs = all.filter(valHasDiv);
  const recs = all.filter(valIsRec);
  $('#val-kpi-total').textContent = all.length;
  $('#val-kpi-ok').textContent    = corretos.length;
  $('#val-kpi-div').textContent   = divs.length;
  const rec = $('#val-kpi-rec'); if(rec) rec.textContent = recs.length;
  setRibbon('validacao', recs.length?'vermelho':(divs.length?'amarelo':'verde'),
    recs.length?`<span class="hl-strong">${recs.length}</span> recusada${recs.length>1?'s':''}`:(divs.length?`<span class="hl-strong">${divs.length}</span> divergência${divs.length>1?'s':''}`:'Portal sem pendências'),
    segBar([{n:corretos.length,color:'var(--green)'},{n:divs.length,color:'var(--amber)'},{n:recs.length,color:'var(--red)'}]),
    statItem('var(--green)','Corretos',corretos.length)+statItem('var(--amber)','Divergências',divs.length)+statItem('var(--red)','Recusados',recs.length));
  // card ativo
  $$('#view-validacao .kpi-card[data-valkpi]').forEach(c => c.classList.toggle('active', c.dataset.valkpi === _valFilter));
  let rows = all;
  if(_valFilter === 'corretos') rows = corretos;
  else if(_valFilter === 'div') rows = divs;
  else if(_valFilter === 'recusado') rows = recs;
  const q = _valSearch.trim().toLowerCase();
  if(q) rows = rows.filter(d => `${d.protocolo} ${d.servico} ${d.placas} ${d.statusPortal} ${d.divergencia}`.toLowerCase().includes(q));
  _valLast = rows;
  const cnt = $('#val-count'); if(cnt) cnt.textContent = rows.length;
  $('#val-tbody').innerHTML = rows.length ? rows.map(d=>{
    const temDiv = valHasDiv(d), recusado = valIsRec(d);
    const cls = recusado ? 'b-vermelho' : (temDiv ? 'b-amarelo' : 'b-verde');
    const base = BASE_INDEX[String(d.protocolo||'').trim()];
    const saida  = base && base.origemETD ? base.origemETD.trim() : '';
    const estado = base && base.estado ? base.estado.trim() : '';
    const ocor   = OCOR_INDEX[String(d.protocolo||'').trim()] || '';
    return `
    <tr class="${recusado||temDiv?'crit':''}">
      ${protoTd(d.protocolo)}
      <td class="mono">${escapeHtml(d.servico)}</td>
      <td class="mono">${escapeHtml(d.placas)}</td>
      <td>${saida ? escapeHtml(saida) : '<span class="ocor-empty">—</span>'}</td>
      <td>${estado ? `<span class="ocor-info">${escapeHtml(estado)}</span>` : '<span class="ocor-empty">—</span>'}</td>
      <td><span class="badge ${cls}"><span class="badge-dot"></span>${escapeHtml(d.statusPortal||'—')}</span></td>
      <td>${temDiv ? `<span class="ocor-alert">${escapeHtml(d.divergencia)}</span>` : '<span class="ocor-empty">—</span>'}</td>
      <td>${ocor ? `<span class="ocor-info" title="${escapeHtml(ocor)}">${escapeHtml(ocor)}</span>` : '<span class="ocor-empty">—</span>'}</td>
    </tr>`;
  }).join('') : `<tr><td colspan="8"><div class="empty-state">Nenhuma rota nesta categoria.</div></td></tr>`;
}
function bindValidacao(){
  const host = $('#view-validacao');
  if(!host || host._valBound) return; host._valBound = true;
  host.addEventListener('click', e => {
    const card = e.target.closest('.kpi-card[data-valkpi]');
    if(!card) return;
    const v = card.dataset.valkpi;
    _valFilter = (_valFilter === v && v !== 'all') ? 'all' : v;   // reclicar volta pra todos
    renderValTable();
  });
}

/* ----------------------------------------------------------------------- */
/* DOCUMENTAÇÃO — mesma regra do Apps Script "Verificar Pendências Docs"     */
/* (verificarAtrasoDocumentos, arquivo DOCS.gs da planilha):                 */
/*  · lê a ETD; coluna DOCS (W). ENVIADO e T1 = enviado. CANCELADO(A),       */
/*    INFRUTIFERA e REVERSA vão pra tabelas próprias (fora de enviado/pend.). */
/*    MW e o resto = pendente (pedido do Caio 12/11: MW entrou nos docs).    */
/*    Cancelado/infrutífera também pela SM (col L) ou Base Estado=Cancelado. */
/*  · prazo conta da saída real (E); sem E, do CPT previsto (D).             */
/*  · pendente há ≥ 20 min = atrasado. ≥ 60 crítico · 40–59 alto.            */
/*  · exceção: E vazio + H (Substatus) = NO PRAZO/ATRASADO → saída já bipada, */
/*    a hora real vem da Base (col T do trecho da ÚLTIMA coleta).            */
/* ----------------------------------------------------------------------- */
const DOCS_ENVIADO = ['ENVIADO','T1'];
const DOCS_FORA = ['cancelado','infrutifera','reversa'];   // situações com tabela própria
const DOCS_H_SAIDA   = ['NO PRAZO','ATRASADO'];
const DOCS_LIMITE_MIN = 20;
let _docsFilter = 'all', _docsSearch = '', _docsDestino = '', _docsCpt = '', _docsLast = [];
// Filtros multi-seleção ficam em filters.docs (tipoDest, tipoCpt, horaCpt). Clicar numa linha
// leva os tipos marcados naquela tabela junto pro detalhe (_docsDestinoTipo / _docsCptTipo).
let _docsDestinoTipo = [], _docsCptTipo = [];
let _docsMsVals = { tipoDest:[], tipoCpt:[], horaCpt:[] };
const docsHoraLbl = iso => { if(!iso) return ''; const d = new Date(iso); return isNaN(d) ? '' : String(d.getHours()).padStart(2,'0')+'h'; };
// data + hora do CPT ("dd/mm HHh") — filtro de horário da tabela por CPT
const docsDataHoraLbl = iso => { if(!iso) return ''; const d = new Date(iso); if(isNaN(d)) return '';
  const p = n => String(n).padStart(2,'0'); return `${p(d.getDate())}/${p(d.getMonth()+1)} ${p(d.getHours())}h`; };
const docsNorm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().trim();

// Exceção "saída bipada" — cópia do dhl_carregarBase do script DOCS.gs:
//  · última coleta = ÚLTIMO trecho com Pickup antes do primeiro Dropoff (trecho vazio no meio não para);
//  · nº de coletas da rota = MAIOR valor entre as viagens da mesma rota (nome até ".SOW"), porque
//    viagem em andamento ainda não registrou o Pickup; sem dado = 1 coleta;
//  · saída = Origem ATD (col T) DESSE trecho. Vazio = a última coleta ainda não saiu → doc não é devido.
const docsNormRota = s => { const r = String(s || '').trim().toUpperCase(); const i = r.indexOf('.SOW'); return i > 0 ? r.slice(0, i) : r; };
function docsSaidasBase(){
  const viagens = {};
  (DASHBOARD_DATA.base || []).forEach(r => {
    const id = String(r.protocolo || '').trim();
    if(!id || id === '0' || isNaN(r.trecho)) return;
    const k = `${r.servico || ''}|${id}`;
    const v = viagens[k] || (viagens[k] = { id, rota: r.servico || '', trechos: {} });
    v.trechos[r.trecho] = { pu: r.pickup || 0, drop: r.dropoff || 0, saida: parseDateBR(r.origemATD) };
  });
  const coletas = {};
  Object.values(viagens).forEach(v => {
    let n = 0;
    for(let t = 1; t <= 20; t++){
      const tr = v.trechos[t]; if(!tr) break;
      if(tr.drop > 0) break;          // começou a entregar: fase de coleta acabou
      if(tr.pu > 0) n = t;            // registrou coleta neste trecho
    }
    const kr = docsNormRota(v.rota);
    if(!coletas[kr] || n > coletas[kr]) coletas[kr] = n;
  });
  const m = {};
  Object.values(viagens).forEach(v => {
    const alvo = coletas[docsNormRota(v.rota)] || 1;
    const tr = v.trechos[alvo];
    if(tr && tr.saida) m[v.id] = tr.saida;   // só entra se a última coleta JÁ saiu
  });
  return m;
}
function docsMinFmt(min){
  if(min == null) return '—';
  const h = Math.floor(min/60), mm = min % 60;
  return h ? `${h}h${String(mm).padStart(2,'0')}` : `${mm} min`;
}
function docsRows(){
  const agora = Date.now();
  const saidas = docsSaidasBase();
  const out = [];
  (DASHBOARD_DATA.etd || []).forEach(d => {
    const proto = String(d.protocolo || '').trim();
    if(!proto) return;
    const st = docsNorm(d.docs);
    const r = {
      protocolo: proto,
      travelId: isNA(d.travelId) ? (d.routeId || '') : String(d.travelId).trim(),
      rota: d.rota || '',
      cpt: d.cpt || null,
      // nome do destino (aba Origem-destino col E); sem cadastro, cai na cidade da SM
      destino: (d.odDestinoNome || d.destino || '—').trim(),
      tipo: (d.tipoRota && !isNA(d.tipoRota) ? d.tipoRota : tipoRota(d.rota)).trim() || '—',
      pacotes: d.pacotesT != null ? d.pacotesT : (d.pacotes != null ? d.pacotes : 0),
      docsTxt: String(d.docs || '').trim(),
      refLabel: '', refHora: null, min: null, sev: ''
    };
    const sm = docsNorm(d.statusSM), est = docsNorm(d.baseEstado);
    let fora = '';
    if(/^CANCEL/.test(st))      fora = 'cancelado';
    else if(/^INFRUT/.test(st)) fora = 'infrutifera';
    else if(st === 'REVERSA')   fora = 'reversa';
    else if(/INFRUT/.test(sm))  fora = 'infrutifera';
    else if(/CANCEL/.test(sm) || est === 'CANCELADO') fora = 'cancelado';
    if(fora){ r.situacao = fora; r.statusSM = String(d.statusSM || '').trim(); r.baseEstado = String(d.baseEstado || '').trim(); out.push(r); return; }
    if(DOCS_ENVIADO.includes(st)){ r.situacao = 'enviado'; out.push(r); return; }
    // pendente: conta o tempo desde a saída (E) ou, sem ela, desde o CPT previsto (D)
    const ref = d.bipagemCPT || d.cpt;
    r.situacao = 'pendente';
    if(ref){
      r.refLabel = d.bipagemCPT ? 'Saída real' : 'CPT previsto';
      r.refHora = ref;
      r.min = Math.floor((agora - new Date(ref).getTime()) / 60000);
    }
    // exceção: D já virou pro próximo CPT, E vazio, mas H diz que saiu → hora real na Base
    if(!(r.min >= DOCS_LIMITE_MIN) && !d.bipagemCPT && DOCS_H_SAIDA.includes(docsNorm(d.substatusH))){
      const sb = saidas[proto];
      if(sb){
        const mb = Math.floor((agora - new Date(sb).getTime()) / 60000);
        if(mb >= DOCS_LIMITE_MIN){ r.refLabel = 'Saída real (Base)'; r.refHora = sb; r.min = mb; }
      }
    }
    if(r.min != null && r.min >= DOCS_LIMITE_MIN){
      r.situacao = 'atrasado';
      r.sev = r.min >= 60 ? 'critico' : (r.min >= 40 ? 'alto' : 'atencao');
    }
    out.push(r);
  });
  return out;
}
const docsCptKey  = iso => iso ? fmtDateTime(iso) : 'Sem CPT';
function docsAgg(rows, keyFn){
  const g = {};
  rows.forEach(r => {
    const k = keyFn(r);
    const a = g[k] || (g[k] = { k, total:0, enviado:0, pendente:0, atrasado:0, pacotes:0, sortKey: r.cpt ? new Date(r.cpt).getTime() : Infinity });
    a.total++; a[r.situacao]++; a.pacotes += Number(r.pacotes) || 0;
  });
  return Object.values(g);
}
function docsSituacaoBadge(r){
  if(r.situacao === 'enviado') return '<span class="badge b-verde"><span class="badge-dot"></span>Enviado</span>';
  if(r.situacao === 'atrasado'){
    const cls = r.sev === 'atencao' ? 'b-amarelo' : 'b-vermelho';
    return `<span class="badge ${cls}"><span class="badge-dot"></span>Pendente</span>`;
  }
  return '<span class="badge b-cinza"><span class="badge-dot"></span>Pendente</span>';
}
function docsAtrasoCell(r){
  if(r.situacao === 'enviado') return '<span class="ocor-empty">—</span>';
  if(r.situacao === 'atrasado'){
    const cor = r.sev === 'critico' ? 'var(--red)' : (r.sev === 'alto' ? '#e8730c' : 'var(--amber)');
    return `<b style="color:${cor}">${docsMinFmt(r.min)}</b> <span class="ocor-empty">desde ${escapeHtml(r.refLabel.toLowerCase())} ${fmtDateTime(r.refHora).slice(-5)}</span>`;
  }
  if(r.min == null) return '<span class="ocor-empty">sem CPT</span>';
  if(r.min < 0) return `<span class="ocor-empty">CPT em ${docsMinFmt(-r.min)}</span>`;
  return `<span class="ocor-empty">no prazo · faltam ${DOCS_LIMITE_MIN - r.min} min</span>`;
}
function renderDocs(){
  if(!$('#view-docs')) return;
  const todas = docsRows();
  const all = todas.filter(r => !DOCS_FORA.includes(r.situacao));
  const fora = {}; DOCS_FORA.forEach(s => { fora[s] = todas.filter(r => r.situacao === s); });
  const env = all.filter(r => r.situacao === 'enviado');
  const pen = all.filter(r => r.situacao === 'pendente');
  const atr = all.filter(r => r.situacao === 'atrasado');
  const crit = atr.filter(r => r.sev === 'critico').length;
  const sumPac = rs => rs.reduce((s,r) => s + (Number(r.pacotes)||0), 0);
  const nf = n => Number(n||0).toLocaleString('pt-BR');
  const badge = $('#badgeDocs'); if(badge) badge.textContent = atr.length;

  // ---- quantidade geral
  $('#docs-kpi-total').textContent = all.length;
  $('#docs-kpi-env').textContent   = env.length;
  $('#docs-kpi-pen').textContent   = pen.length;
  $('#docs-kpi-atr').textContent   = atr.length;
  $('#docs-kpi-pac').textContent   = nf(sumPac(all));
  $('#docs-kpi-total-sub').textContent = 'Rotas da ETD (sem canceladas, infrutíferas e reversas)';
  [['can','cancelado'],['inf','infrutifera'],['rev','reversa']].forEach(([id, s]) => {
    const v = $('#docs-kpi-'+id); if(v) v.textContent = fora[s].length;
    const sb = $('#docs-kpi-'+id+'-sub'); if(sb) sb.textContent = `${nf(sumPac(fora[s]))} pacotes · ver tabela abaixo`;
  });
  $('#docs-kpi-env-sub').textContent = all.length ? `${Math.round(env.length/all.length*100)}% emitidos · ${nf(sumPac(env))} pacotes` : '—';
  $('#docs-kpi-pen-sub').textContent = `Aguardando saída ou < ${DOCS_LIMITE_MIN} min · ${nf(sumPac(pen))} pacotes`;
  $('#docs-kpi-atr-sub').textContent = `${crit} crítico(s) ≥ 60 min · ${nf(sumPac(atr))} pacotes`;
  $('#docs-kpi-pac-sub').textContent = `${nf(sumPac(pen) + sumPac(atr))} pacotes sem documento`;
  setRibbon('docs', atr.length ? (crit ? 'vermelho' : 'amarelo') : 'verde',
    atr.length ? `<span class="hl-strong">${atr.length}</span> documento${atr.length>1?'s':''} atrasado${atr.length>1?'s':''} (&gt;${DOCS_LIMITE_MIN} min)` : 'Documentação em dia',
    segBar([{n:env.length,color:'var(--green)'},{n:pen.length,color:'var(--grey)'},{n:atr.length,color:'var(--red)'}]),
    statItem('var(--green)','Enviados',env.length)+statItem('var(--grey)','Pendentes',pen.length)+statItem('var(--red)','Atrasados',atr.length));
  $$('#view-docs .kpi-card[data-docskpi]').forEach(c => c.classList.toggle('active', c.dataset.docskpi === _docsFilter));

  // ---- visão por horário, SEPARADA POR DATA (barra = dia + hora do CPT, em ordem cronológica)
  const slots = {};
  all.forEach(r => {
    if(!r.cpt) return;
    const d = new Date(r.cpt); if(isNaN(d)) return;
    const t0 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()).getTime();
    const s = slots[t0] || (slots[t0] = { lbl: `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}h`, enviado:0, pendente:0, atrasado:0 });
    s[r.situacao]++;
  });
  const sk = Object.keys(slots).map(Number).sort((a,b) => a-b);
  const porHora = { enviado: sk.map(k => slots[k].enviado), pendente: sk.map(k => slots[k].pendente), atrasado: sk.map(k => slots[k].atrasado) };
  const cv = $('#chart-docs-hora');
  if(cv && typeof Chart !== 'undefined'){
    destroyChart('docsHora');
    charts.docsHora = new Chart(cv, { type:'bar',
      data:{ labels: sk.map(k => slots[k].lbl), datasets:[
        { label:'Enviado',  data:porHora.enviado,  backgroundColor:PALETTE.green, borderRadius:3, borderWidth:0, stack:'s' },
        { label:'Pendente', data:porHora.pendente, backgroundColor:PALETTE.grey,  borderRadius:3, borderWidth:0, stack:'s' },
        { label:'Atrasado', data:porHora.atrasado, backgroundColor:PALETTE.red,   borderRadius:3, borderWidth:0, stack:'s' } ] },
      options:{ responsive:true, maintainAspectRatio:false,
        scales:{ x:{ stacked:true, ticks:{ maxRotation:60, minRotation:45, autoSkip:false, font:{ size:10 } } }, y:{ stacked:true, beginAtZero:true, ticks:{ precision:0 } } },
        plugins:{ legend:{ position:'bottom', labels:{ boxWidth:10 } } } } });
  }

  // ---- visão por destino e quantidade por CPT (clicar filtra a tabela de detalhe)
  // filtros multi-seleção (mesmo componente das abas ETA/ETD): tipo de rota em cada tabela + horário do CPT
  const tipos = uniqueSorted(all.map(r => r.tipo));
  const horaTs = {};   // rótulo "dd/mm HHh" → timestamp, pra ordenar cronológico
  all.forEach(r => { const l = docsDataHoraLbl(r.cpt); if(l){ const t = new Date(r.cpt).getTime(); if(!(l in horaTs) || t < horaTs[l]) horaTs[l] = t; } });
  const horasCpt = Object.keys(horaTs).sort((a,b) => horaTs[a] - horaTs[b]);
  _docsMsVals = { tipoDest: tipos, tipoCpt: tipos, horaCpt: horasCpt };
  $$('.ms[data-tab="docs"]').forEach(c => {
    if(c.classList.contains('open')) refreshMsBadge(c);   // aberto: não reconstrói (mantém aberto)
    else buildMultiSelect(c, _docsMsVals[c.dataset.key] || []);
  });
  const fD = filters.docs;
  const aggRow = (a, attr, active) => `
    <tr data-${attr}="${escapeHtml(a.k)}" class="${a.atrasado?'crit':''}${active?' docs-sel':''}" style="cursor:pointer">
      <td class="mono">${escapeHtml(a.k)}</td>
      <td class="num">${a.total}</td>
      <td class="num" style="color:var(--green)">${a.enviado}</td>
      <td class="num">${a.pendente}</td>
      <td class="num" style="color:var(--red)">${a.atrasado||''}</td>
      <td class="num">${nf(a.pacotes)}</td>
      <td class="num">${Math.round(a.enviado/a.total*100)}%</td>
    </tr>`;
  const baseDest = all.filter(r => !fD.tipoDest.length || fD.tipoDest.includes(r.tipo));
  const porDestino = docsAgg(baseDest, r => r.destino).sort((a,b) => (b.atrasado+b.pendente) - (a.atrasado+a.pendente) || b.total - a.total);
  $('#docs-destino-tbody').innerHTML = porDestino.length ? porDestino.map(a => aggRow(a,'destino',a.k===_docsDestino)).join('')
    : `<tr><td colspan="7"><div class="empty-state">Sem rotas deste tipo.</div></td></tr>`;
  const baseCpt = all.filter(r => (!fD.tipoCpt.length || fD.tipoCpt.includes(r.tipo))
                               && (!fD.horaCpt.length || fD.horaCpt.includes(docsDataHoraLbl(r.cpt))));
  const porCpt = docsAgg(baseCpt, r => docsCptKey(r.cpt)).sort((a,b) => a.sortKey - b.sortKey);
  $('#docs-cpt-tbody').innerHTML = porCpt.length ? porCpt.map(a => aggRow(a,'cpt',a.k===_docsCpt)).join('')
    : `<tr><td colspan="7"><div class="empty-state">Sem rotas deste tipo.</div></td></tr>`;
  const sumRow = (rs, el) => { const e = $(el); if(e) e.textContent = `${rs.length} rotas · ${nf(sumPac(rs))} pacotes`; };
  sumRow(baseDest, '#docs-destino-cnt'); sumRow(baseCpt, '#docs-cpt-cnt');

  // ---- visão geral (detalhe)
  let rows = all;
  if(_docsFilter === 'enviado')  rows = env;
  else if(_docsFilter === 'pendente') rows = pen;
  else if(_docsFilter === 'atrasado') rows = atr;
  else if(_docsFilter === 'abertos')  rows = pen.concat(atr);
  if(_docsDestino){ rows = rows.filter(r => r.destino === _docsDestino && (!_docsDestinoTipo.length || _docsDestinoTipo.includes(r.tipo))); }
  if(_docsCpt){     rows = rows.filter(r => docsCptKey(r.cpt) === _docsCpt && (!_docsCptTipo.length || _docsCptTipo.includes(r.tipo))); }
  const q = _docsSearch.trim().toLowerCase();
  if(q) rows = rows.filter(r => `${r.protocolo} ${r.travelId} ${r.rota} ${r.destino} ${r.tipo} ${r.docsTxt}`.toLowerCase().includes(q));
  // atrasados primeiro (maior atraso), depois pendentes, depois enviados; dentro, por CPT
  const ord = { atrasado:0, pendente:1, enviado:2 };
  rows = rows.slice().sort((a,b) => (ord[a.situacao]-ord[b.situacao]) || ((b.min||0)-(a.min||0)) * (a.situacao==='atrasado'?1:0) || ((a.cpt?new Date(a.cpt):Infinity) - (b.cpt?new Date(b.cpt):Infinity)));
  _docsLast = rows;
  const sel = [_docsDestino && `destino ${_docsDestino}${_docsDestinoTipo.length ? ` (${_docsDestinoTipo.join(', ')})` : ''}`,
               _docsCpt && `CPT ${_docsCpt}${_docsCptTipo.length ? ` (${_docsCptTipo.join(', ')})` : ''}`].filter(Boolean).join(' · ');
  const fl = $('#docs-filtro-sel');
  if(fl){ fl.style.display = sel ? '' : 'none'; fl.innerHTML = sel ? `${escapeHtml(sel)} <b>✕</b>` : ''; }
  $('#docs-count').textContent = rows.length;
  $('#docs-count-pac').textContent = nf(sumPac(rows));
  $('#docs-tbody').innerHTML = rows.length ? rows.map(r => `
    <tr class="${r.situacao==='atrasado' && r.sev!=='atencao'?'crit':''}">
      <td class="mono">${escapeHtml(r.protocolo)}</td>
      <td class="mono">${r.travelId ? escapeHtml(r.travelId) : '<span class="ocor-empty">—</span>'}</td>
      <td class="mono">${escapeHtml(r.rota)}</td>
      <td>${escapeHtml(r.destino)}</td>
      <td>${escapeHtml(r.tipo)}</td>
      <td>${fmtDateTime(r.cpt)}</td>
      <td>${docsSituacaoBadge(r)}${r.docsTxt && r.situacao!=='enviado' ? ` <span class="ocor-empty" title="Coluna DOCS">${escapeHtml(r.docsTxt)}</span>` : ''}</td>
      <td>${docsAtrasoCell(r)}</td>
      <td class="num">${nf(r.pacotes)}</td>
    </tr>`).join('') : `<tr><td colspan="9"><div class="empty-state">Nenhuma rota nesta categoria.</div></td></tr>`;

  // ---- tabelas próprias: canceladas, infrutíferas, reversas
  [['cancelado','#docs-can-tbody','#docs-can-cnt'],['infrutifera','#docs-inf-tbody','#docs-inf-cnt'],['reversa','#docs-rev-tbody','#docs-rev-cnt']].forEach(([s, tb, cn]) => {
    const rs = fora[s].slice().sort((a,b) => (a.cpt?new Date(a.cpt):Infinity) - (b.cpt?new Date(b.cpt):Infinity));
    const c = $(cn); if(c) c.textContent = `${rs.length} rotas · ${nf(sumPac(rs))} pacotes`;
    const t = $(tb); if(!t) return;
    t.innerHTML = rs.length ? rs.map(r => {
      const motivo = [r.docsTxt && `DOCS: ${r.docsTxt}`, r.statusSM && `SM: ${r.statusSM}`, r.baseEstado && `Base: ${r.baseEstado}`].filter(Boolean).join(' · ');
      return `<tr>
        <td class="mono">${escapeHtml(r.protocolo)}</td>
        <td class="mono">${r.travelId ? escapeHtml(r.travelId) : '<span class="ocor-empty">—</span>'}</td>
        <td class="mono">${escapeHtml(r.rota)}</td>
        <td>${escapeHtml(r.destino)}</td>
        <td>${escapeHtml(r.tipo)}</td>
        <td>${fmtDateTime(r.cpt)}</td>
        <td class="num">${nf(r.pacotes)}</td>
        <td><span class="ocor-info">${escapeHtml(motivo || '—')}</span></td>
      </tr>`; }).join('') : `<tr><td colspan="8"><div class="empty-state">Nenhuma rota.</div></td></tr>`;
  });
}
function bindDocs(){
  const host = $('#view-docs');
  if(!host || host._docsBound) return; host._docsBound = true;
  host.addEventListener('click', e => {
    const card = e.target.closest('.kpi-card[data-docskpi]');
    if(card){ const v = card.dataset.docskpi; _docsFilter = (_docsFilter === v && v !== 'all') ? 'all' : v; renderDocs(); return; }
    const to = e.target.closest('tr[data-destino]');
    if(to){ _docsDestino = (_docsDestino === to.dataset.destino) ? '' : to.dataset.destino; _docsDestinoTipo = _docsDestino ? filters.docs.tipoDest.slice() : []; renderDocs(); return; }
    const tc = e.target.closest('tr[data-cpt]');
    if(tc){ _docsCpt = (_docsCpt === tc.dataset.cpt) ? '' : tc.dataset.cpt; _docsCptTipo = _docsCpt ? filters.docs.tipoCpt.slice() : []; renderDocs(); return; }
    if(e.target.closest('#docs-filtro-sel')){ _docsDestino = ''; _docsCpt = ''; _docsDestinoTipo = []; _docsCptTipo = []; renderDocs(); }
  });
  const s = $('#f-docs-search'); if(s) s.addEventListener('input', () => { _docsSearch = s.value; renderDocs(); });
  const ex = $('#docs-export'); if(ex) ex.addEventListener('click', () => {
    const lbl = { enviado:'Enviado', pendente:'Pendente', atrasado:'Pendente (atrasado)' };
    const cols = [{label:'Protocolo',get:r=>r.protocolo},{label:'Travel ID',get:r=>r.travelId},{label:'Nomenclatura',get:r=>r.rota},{label:'Destino',get:r=>r.destino},{label:'Tipo de rota',get:r=>r.tipo},{label:'CPT',get:r=>fmtDateTime(r.cpt)},{label:'Situação',get:r=>lbl[r.situacao]},{label:'Atraso emissão (min)',get:r=>r.situacao==='atrasado'?r.min:''},{label:'Referência',get:r=>r.situacao==='atrasado'?`${r.refLabel} ${fmtDateTime(r.refHora)}`:''},{label:'Pacotes',get:r=>r.pacotes},{label:'DOCS',get:r=>r.docsTxt}];
    downloadCsv('documentacao.csv', toCsv(cols, _docsLast));
  });
}

/* ----------------------------------------------------------------------- */
/* Gráficos                                                                 */
/* ----------------------------------------------------------------------- */
Chart.defaults.color = PALETTE.dim;
Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.font.size = 11;

function destroyChart(key){ if(charts[key]){ charts[key].destroy(); delete charts[key]; } }

function renderEtaCharts(rows){
  // Resultado de chegada (doughnut): No prazo (G<F) / Atrasado / Aguardando
  const noprazo    = rows.filter(d => d.classificacao === 'verde').length;
  const atraso     = rows.filter(d => d.classificacao === 'vermelho').length;
  const aguardando = rows.filter(d => d.classificacao === 'cinza').length;
  destroyChart('etaStatus');
  charts.etaStatus = new Chart($('#chartEtaStatus'), {
    type:'doughnut',
    data:{ labels:['No prazo','Atrasado','Aguardando'],
      datasets:[{ data:[noprazo,atraso,aguardando],
        backgroundColor:[PALETTE.green, PALETTE.red, PALETTE.grey], borderWidth:0 }] },
    options:{ responsive:true, maintainAspectRatio:false, cutout:'62%',
      plugins:{legend:{position:'bottom', labels:{padding:12, usePointStyle:true, pointStyle:'circle'}}} }
  });
}

function renderEtdBuckets(rows){
  const noprazo = rows.filter(d => d.risco === 'verde').length;
  const risco   = rows.filter(d => d.risco === 'amarelo').length;
  const atraso  = rows.filter(d => d.risco === 'vermelho').length;
  destroyChart('etdBuckets');
  charts.etdBuckets = new Chart($('#chartEtdBuckets'), {
    type:'doughnut',
    data:{ labels:['No prazo (≤46)','Risco (47–55)','Possível atraso (>55)'],
      datasets:[{ data:[noprazo,risco,atraso],
        backgroundColor:[PALETTE.green, PALETTE.amber, PALETTE.red], borderWidth:0 }] },
    options:{ responsive:true, maintainAspectRatio:false, cutout:'60%',
      plugins:{legend:{position:'bottom', labels:{padding:10, usePointStyle:true, pointStyle:'circle', font:{size:10}}}} }
  });
}

/* ----------------------------------------------------------------------- */
/* Orquestração de render                                                   */
/* ----------------------------------------------------------------------- */
function refreshEta(){
  const rows = getEtaFiltered();
  renderEtaKpis(rows);
  renderEtaRibbon(rows);
  renderEtaTable(rows);
  renderEtaCharts(rows);
  reapplySorts(); markWatched();
}
function refreshEtd(){
  const rows = getEtdFiltered();
  renderEtdKpis(rows);
  renderEtdRibbon(rows);
  renderEtdBuckets(rows.filter(d => !d.naoPrioritaria));
  renderEtdTables(rows);
  reapplySorts(); markWatched();
}

/* ----------------------------------------------------------------------- */
/* Status ribbon (assinatura: leitura de comando no topo da aba)            */
/* ----------------------------------------------------------------------- */
function segBar(parts){
  const total = parts.reduce((s,p)=>s+p.n,0) || 1;
  return parts.map(p => p.n>0 ? `<span style="width:${(p.n/total*100).toFixed(1)}%;background:${p.color}"></span>` : '').join('');
}
function statItem(color, label, n){
  return `<div class="os"><i style="background:${color}"></i>${label} <b>${n}</b></div>`;
}
function setRibbon(tab, state, headlineHtml, barHtml, statsHtml){
  const rib = $('#ribbon-'+tab);
  if(rib){ rib.classList.remove('state-verde','state-amarelo','state-vermelho'); rib.classList.add('state-'+state); }
  $('#'+tab+'-ops-headline').innerHTML = headlineHtml;
  $('#'+tab+'-ops-bar').innerHTML = barHtml;
  $('#'+tab+'-ops-stats').innerHTML = statsHtml;
}
function renderEtaRibbon(rows){
  const np = rows.filter(d => d.classificacao === 'verde').length;
  const at = rows.filter(d => d.classificacao === 'vermelho').length;
  const ag = rows.filter(d => d.classificacao === 'cinza').length;
  const state = at>0 ? 'vermelho' : 'verde';
  const hl = at>0
    ? `<span class="hl-strong">${at}</span> chegada${at>1?'s':''} atrasada${at>1?'s':''}`
    : (rows.length ? 'Todas as chegadas no prazo' : 'Sem rotas no momento');
  setRibbon('eta', state, hl,
    segBar([{n:np,color:'var(--green)'},{n:at,color:'var(--red)'},{n:ag,color:'var(--grey)'}]),
    statItem('var(--green)','No prazo',np)+statItem('var(--red)','Atrasado',at)+statItem('var(--grey)','Aguardando',ag));
}
function renderEtdRibbon(rows){
  const prio = rows.filter(d => !d.naoPrioritaria);
  const np = prio.filter(d => d.risco === 'verde').length;
  const ri = prio.filter(d => d.risco === 'amarelo').length;
  const at = prio.filter(d => d.risco === 'vermelho').length;
  const pa = rows.filter(d => d.parado).length;
  const state = (at>0 || pa>0) ? 'vermelho' : (ri>0 ? 'amarelo' : 'verde');
  let hl;
  if(at>0 || pa>0){
    const bits = [];
    if(at>0) bits.push(`<span class="hl-strong">${at}</span> em possível atraso`);
    if(pa>0) bits.push(`<span class="hl-strong">${pa}</span> parada${pa>1?'s':''}`);
    hl = bits.join(' · ');
  } else if(ri>0){
    hl = `<span class="hl-strong" style="color:var(--amber)">${ri}</span> rota${ri>1?'s':''} em risco`;
  } else {
    hl = rows.length ? 'Frota fluindo no prazo' : 'Sem rotas em viagem';
  }
  setRibbon('etd', state, hl,
    segBar([{n:np,color:'var(--green)'},{n:ri,color:'var(--amber)'},{n:at,color:'var(--red)'}]),
    statItem('var(--green)','No prazo',np)+statItem('var(--amber)','Risco',ri)+statItem('var(--red)','Possível atraso',at)+statItem('var(--grey)','Parados',pa));
}

// nav badges (trilho) sinalizam onde estão os problemas — sobre os dados completos
function setNavBadge(id, kind){
  const el = $('#'+id); if(!el) return;
  el.classList.remove('bad','warn'); if(kind) el.classList.add(kind);
}
function updateNavHealth(){
  const etd = opRows('etd').filter(d => !d.finalizada);
  const etdBad  = etd.some(d => (!d.naoPrioritaria && d.risco === 'vermelho') || d.parado);
  const etdWarn = etd.some(d => !d.naoPrioritaria && d.risco === 'amarelo');
  setNavBadge('badgeEtd', etdBad ? 'bad' : (etdWarn ? 'warn' : ''));
  const eta = opRows('eta');
  setNavBadge('badgeEta', eta.some(d => d.classificacao === 'vermelho') ? 'bad' : '');
}

/* ----------------------------------------------------------------------- */
/* Central de Alertas — consolida tudo que exige ação agora                 */
/* ----------------------------------------------------------------------- */
function buildAlerts(){
  const A = [];
  (DASHBOARD_DATA.eta || []).forEach(d => {
    if(d.ehXpt) return;   // XPT à parte
    if(d.classificacao === 'vermelho')
      A.push({ sev:3, cls:'b-vermelho', origem:'ETA', protocolo:d.protocolo, nomen:d.rota, what:'Chegada atrasada', where:`${d.origem||'?'} → ${d.destino||'?'}`, detail:(d.atrasoMin!=null?d.atrasoMin+' min de atraso':'') });
  });
  (DASHBOARD_DATA.etd || []).forEach(d => {
    if(d.finalizada || d.naoPrioritaria) return;
    if(d.risco === 'vermelho')
      A.push({ sev:3, cls:'b-vermelho', origem:'ETD', protocolo:d.protocolo, nomen:d.rota, what:'Possível atraso', where:d.destino||'?', detail:(d.kmMedio!=null?d.kmMedio+' km/h necessários':'') });
    if(d.parado)
      A.push({ sev:2, cls:'b-amarelo', origem:'ETD', protocolo:d.protocolo, nomen:d.rota, what:'Veículo parado', where:d.destino||'?', detail:d.statusSM||'' });
    if(d.ocorrencia && d.risco === 'vermelho')
      A.push({ sev:2, cls:'b-amarelo', origem:'ETD', protocolo:d.protocolo, nomen:d.rota, what:'Ocorrência em sistema', where:d.destino||'?', detail:d.ocorrencia });
  });
  (DASHBOARD_DATA.validacao || []).forEach(d => {
    if((d.divergencia||'').trim())
      A.push({ sev:1, cls:'b-cinza', origem:'PORTAL', protocolo:d.protocolo, nomen:d.servico, what:'Divergência no portal', where:d.servico||'?', detail:d.divergencia });
  });
  A.sort((a,b) => b.sev - a.sev);
  return A;
}
// Nomenclatura (rota) de um protocolo, buscando em ETD e depois ETA
function nomenFor(proto){
  const p = String(proto).trim();
  const etd = (DASHBOARD_DATA.etd || []).find(d => String(d.protocolo).trim() === p);
  if(etd && etd.rota) return etd.rota;
  const eta = (DASHBOARD_DATA.eta || []).find(d => String(d.protocolo).trim() === p);
  if(eta && eta.rota) return eta.rota;
  return '';
}
// Rótulo padrão de rota: protocolo + nomenclatura
function rotaLabel(proto, nomen){
  const n = (nomen != null && nomen !== '') ? nomen : nomenFor(proto);
  return `<span class="rt-proto mono">${escapeHtml(proto)}</span>${n ? `<span class="rt-nomen">${escapeHtml(n)}</span>` : ''}`;
}
function renderAlertas(){
  const A = buildAlerts();
  const reds = A.filter(a => a.cls === 'b-vermelho');
  const ambs = A.filter(a => a.cls === 'b-amarelo');
  const greys = A.filter(a => a.cls === 'b-cinza');
  const hl = $('#alertas-headline');
  if(hl) hl.innerHTML = A.length ? `<span class="hl-strong">${A.length}</span> ite${A.length>1?'ns':'m'} exige${A.length>1?'m':''} ação agora` : 'Operação sob controle';
  const rib = $('#ribbon-alertas');
  if(rib){ rib.classList.remove('state-verde','state-amarelo','state-vermelho'); rib.classList.add(reds.length?'state-vermelho':(ambs.length?'state-amarelo':'state-verde')); }
  const st = $('#alertas-stats');
  if(st) st.innerHTML = statItem('var(--red)','Críticos',reds.length) + statItem('var(--amber)','Atenção',ambs.length) + statItem('var(--grey)','Portal',greys.length);
  const nb = $('#badgeAlertas');
  if(nb){ nb.textContent = A.length; nb.classList.remove('bad','warn'); if(reds.length) nb.classList.add('bad'); else if(ambs.length) nb.classList.add('warn'); }
  fillLane('crit', reds, 'crit');
  fillLane('warn', ambs, 'warn');
  fillLane('info', greys, 'info');
  renderAlertasPrecisaOcorrencia();
}
// Risco de justificativa: viagens FINALIZADAS com ATRASO e SEM ocorrência (últimos 3 dias)
let _riscoRows = []; let _riscoSeq = 0; const _riscoRowMap = {};
async function fetchAtrasosSemOcorrencia(){
  // Histórico COMPLETO (todos os dias) — é uma tabela de cobrança: nada de atraso sem
  // ocorrência pode escapar. Data inicial bem anterior ao início da operação.
  const end = new Date();
  const fmt = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const res = await fetchHistorico('2024-01-01', fmt(end));
  if(!res.ok && !res.rows.length) return;
  _riscoRows = res.rows
    .filter(r => !/xpt/i.test(r.servico||''))   // XPT é operação à parte — fora do risco Line Haul
    .filter(r => /finaliz/i.test(r.estado||'') && /atrasad/i.test(r.resultado||''))
    .filter(r => !relJustificativa(r))    // sem ocorrência em sistema E sem causa raiz
    .filter(r => !preCheckinNoPrazo(r))   // pré check-in no destino antes do prazo = chegou no prazo (GPS), não precisa ocorrência
    .filter(r => {
      // A BASE MANDA (fonte da verdade do estado atual). Se o protocolo ainda está na Base como
      // Pendente ou Em andamento, a viagem NÃO finalizou — o "Finalizado/Atrasado" do histórico é
      // dado velho (a Base é janela rolante; o Supabase guardou um estado que já mudou). Descarta.
      const b = BASE_INDEX[String(r.rostering_id||'').trim()] || BASE_ROUTE_INDEX[String(r.route_id||'').trim()];
      if(!b) return true;   // saiu da janela da Base (histórico antigo, sem como conferir) — mantém
      const est = String(b.estado||'').trim().toLowerCase();
      return est !== 'pendente' && !/andamento/.test(est);
    });
  // dedupe: 1 linha por protocolo|trecho. O mesmo trecho pode ter registro fase ETD (viagem) e
  // fase ETA (chegada na origem) — é a MESMA viagem, então mostra uma vez só, preferindo a ETD.
  const _rDedup = {};
  for(const r of _riscoRows){
    const k = (r.rostering_id || r.route_id || '') + '|' + (r.trecho || '');
    if(!_rDedup[k] || (_rDedup[k].fase !== 'ETD' && r.fase === 'ETD')) _rDedup[k] = r;
  }
  _riscoRows = Object.values(_rDedup);
  _riscoRows.sort((a,b) => String(b.data||'').localeCompare(String(a.data||'')));  // data ISO (yyyy-MM-dd) — mais recentes no topo
  renderAlertasRisco();
}
// Chegou no prazo pelo GPS: pré check-in no destino antes do ETA de destino (Base como referência)
function preCheckinNoPrazo(r){
  const pc = parseDateBR(r.pre_check_destino);   // aceita BR e ISO, devolve string ISO (ou null)
  const eta = parseDateBR(r.destino_eta);
  return !!(pc && eta && new Date(pc) < new Date(eta));
}
function renderAlertasRisco(){
  const cnt = $('#alertas-risco-cnt'); if(cnt) cnt.textContent = _riscoRows.length;
  const tb = $('#alertas-risco-tbody'); if(!tb) return;
  _riscoSeq = 0; for(const k in _riscoRowMap) delete _riscoRowMap[k];
  if(!_riscoRows.length){ tb.innerHTML = `<tr><td colspan="8"><div class="empty-state">Nenhum atraso sem ocorrência no histórico. 👍</div></td></tr>`; return; }
  tb.innerHTML = _riscoRows.map(r => { const rid = _riscoSeq++; _riscoRowMap[rid] = r;
    return `<tr class="rel-click crit" data-rrid="${rid}"><td>${relIdCell(r)}</td><td class="mono">${escapeHtml(r.servico||'—')}</td><td>${escapeHtml(tipoRota(r.servico))}</td><td>${fmtHora(r.origem_eta)}</td><td>${fmtHora(r.destino_eta)}</td><td>${escapeHtml(r.estado||'—')}</td><td>${escapeHtml(r.resultado||'—')}</td><td><span class="ocor-alert">sem ocorrência</span></td></tr>`;
  }).join('');
}
// Mostra um horário formatado. Aceita string BR (dd/mm/yyyy HH:mm), string ISO
// (yyyy-MM-dd HH:mm, vinda do Supabase) ou Date. parseDateBR normaliza tudo pra string ISO,
// que é o que fmtDateTime consome. '—' quando vazio/ inválido.
function fmtHora(v){
  if(v == null || v === '') return '—';
  const iso = parseDateBR(v);
  return iso ? fmtDateTime(iso) : escapeHtml(String(v));
}
// Rotas AO VIVO que precisam de ocorrência (constam atraso, sem ocorrência, pré check-in não salvou)
function renderAlertasPrecisaOcorrencia(){
  const rows = (DASHBOARD_DATA.etd || []).filter(d => d.precisaOcorrencia);
  const cnt = $('#alertas-ocor-cnt'); if(cnt) cnt.textContent = rows.length;
  const tb = $('#alertas-ocor-tbody'); if(!tb) return;
  if(!rows.length){
    tb.innerHTML = `<tr><td colspan="7"><div class="empty-state">Nenhuma rota pendente de ocorrência — as atrasadas já têm justificativa ou chegaram no prazo pelo pré check-in. 👍</div></td></tr>`;
    return;
  }
  rows.sort((a,b) => (b.risco==='vermelho'?1:0) - (a.risco==='vermelho'?1:0) || (b.parado?1:0) - (a.parado?1:0));
  tb.innerHTML = rows.map(d => {
    const motivo = d.risco==='vermelho' ? 'Possível atraso' : (d.parado ? 'Veículo parado' : 'Atrasado');
    return `<tr class="crit" data-proto="${escapeHtml(d.protocolo)}" style="cursor:pointer">
      ${protoTd(d.protocolo)}
      <td class="mono">${escapeHtml(d.rota||'—')}</td>
      <td>${escapeHtml(d.destino||'—')}</td>
      <td><span class="ocor-alert">${motivo}</span></td>
      <td>${escapeHtml(d.statusSM||'—')}</td>
      <td>${fmtHora(d.origemETA)}</td>
      <td>${fmtHora(d.etaDestino)}</td>
    </tr>`;
  }).join('');
}
function fillLane(key, arr, cls){
  const el = $('#lane-'+key), cnt = $('#lane-cnt-'+key);
  if(cnt) cnt.textContent = arr.length;
  if(!el) return;
  if(!arr.length){ el.innerHTML = `<div class="lane-empty">Nada por aqui.</div>`; return; }
  el.innerHTML = arr.map(a => `
    <div class="alert-card ac-${cls}" data-proto="${escapeHtml(a.protocolo)}">
      <div class="ac-top"><span class="ac-tag">${escapeHtml(a.origem)}</span><span class="ac-proto mono">${escapeHtml(a.protocolo)}</span></div>
      ${a.nomen ? `<div class="ac-nomen">${escapeHtml(a.nomen)}</div>` : ''}
      <div class="ac-what">${escapeHtml(a.what)}</div>
      <div class="ac-where">${escapeHtml(a.where)}</div>
      ${a.detail ? `<div class="ac-detail">${escapeHtml(a.detail)}</div>` : ''}
    </div>`).join('');
}

/* ---- Histórico leve (localStorage) + tendência de pontualidade ---------- */
function snapshotPcts(){
  const eta = (DASHBOARD_DATA.eta || []).filter(d => !d.ehXpt);
  const np = eta.filter(d => d.classificacao === 'verde').length, at = eta.filter(d => d.classificacao === 'vermelho').length;
  const etaPct = (np + at) ? Math.round(np / (np + at) * 100) : null;
  const prio = (DASHBOARD_DATA.etd || []).filter(d => !d.naoPrioritaria && !d.finalizada && !d.naoIniciada);
  const v = prio.filter(d => d.risco === 'verde').length;
  const etdPct = prio.length ? Math.round(v / prio.length * 100) : null;
  return { etaPct, etdPct };
}
function recordSnapshot(){
  const { etaPct, etdPct } = snapshotPcts();
  try {
    const h = JSON.parse(localStorage.getItem('dhl_hist') || '[]');
    h.push({ t: Date.now(), eta: etaPct, etd: etdPct });
    while(h.length > 60) h.shift();
    localStorage.setItem('dhl_hist', JSON.stringify(h));
  } catch(e){}
}
function sparkSvg(vals, color){
  const w = 320, h = 64, pad = 8, n = vals.length;
  const x = i => pad + (n === 1 ? 0 : i * (w - 2*pad) / (n - 1));
  const y = v => h - pad - (v / 100) * (h - 2*pad);
  const pts = vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = vals[n - 1];
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" preserveAspectRatio="none" style="display:block">
    <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${x(n-1).toFixed(1)}" cy="${y(last).toFixed(1)}" r="3" fill="${color}"/></svg>`;
}
function renderTrend(){
  const el = $('#trend-spark'); if(!el) return;
  let h = [];
  try { h = JSON.parse(localStorage.getItem('dhl_hist') || '[]'); } catch(e){}
  const vals = h.map(x => x.etd).filter(v => v != null);
  if(vals.length < 2){
    el.innerHTML = `<div class="empty-state" style="padding:18px 8px">Coletando leituras… a tendência aparece conforme o painel atualiza (a cada 5 min).</div>`;
    return;
  }
  const cur = vals[vals.length - 1], delta = cur - vals[0];
  const arrow = delta > 0 ? '▲' : (delta < 0 ? '▼' : '■');
  const dcolor = delta > 0 ? 'var(--green)' : (delta < 0 ? 'var(--red)' : 'var(--text-dim)');
  el.innerHTML = sparkSvg(vals, '#16a34a') +
    `<div style="display:flex;align-items:baseline;gap:10px;margin-top:9px">
       <span style="font-family:var(--font-num);font-weight:700;font-size:26px;color:var(--text)">${cur}%</span>
       <span style="font-size:12px;color:${dcolor}">${arrow} ${Math.abs(delta)} pp desde o início</span>
       <span style="font-size:11px;color:var(--text-dim);margin-left:auto">${vals.length} leituras</span>
     </div>`;
}

/* ---- Painel de Gestão (visão executiva) -------------------------------- */
const SLA_META = 90;
function slaStat(label, pct){
  if(pct == null) return `<div class="os"><i style="background:var(--grey)"></i>${label} <b>—</b></div>`;
  const col = pct>=SLA_META ? 'var(--green)' : (pct>=SLA_META-10 ? 'var(--amber)' : 'var(--red)');
  return `<div class="os"><i style="background:${col}"></i>${label} <b style="color:${col}">${pct}%</b></div>`;
}
let gestaoDestSel = null;
function destKey(s){ return (s||'—').split(',')[0].trim() || '—'; }
// Ofensores: toda rota que exige ação, com o MOTIVO do atraso/risco
function buildOfensores(){
  const out = [];
  (DASHBOARD_DATA.eta || []).forEach(d => {
    if(d.ehXpt) return;   // XPT à parte
    if(d.classificacao === 'vermelho')
      out.push({ proto:d.protocolo, nomen:d.rota, origem:d.origem, destino:d.destino, fonte:'ETA', sev:3, cls:'b-vermelho',
        status:'Chegada atrasada', motivo:(d.atrasoMin!=null?`Atrasada ${d.atrasoMin} min na chegada à origem`:'Chegada atrasada na origem') });
  });
  (DASHBOARD_DATA.etd || []).forEach(d => {
    if(d.finalizada || d.naoPrioritaria) return;
    let row = null;
    if(d.risco === 'vermelho')      row = { sev:3, cls:'b-vermelho', status:'Possível atraso', motivo:`Precisa manter ${d.kmMedio} km/h de média p/ chegar no prazo` };
    else if(d.parado)               row = { sev:2, cls:'b-amarelo',  status:'Parado',          motivo:`Veículo parado — ${d.statusSM||'sem status na SM'}` };
    else if(d.risco === 'amarelo')  row = { sev:1, cls:'b-amarelo',  status:'Em risco',        motivo:`Precisa manter ${d.kmMedio} km/h de média` };
    if(!row) return;
    if(d.causaRaiz) row.motivo += ` · Causa raiz: ${d.causaRaiz}`;
    if(d.ocorrencia) row.motivo += ` · Ocorrência: ${d.ocorrencia}`;
    if(d.velocidadeAtual != null) row.motivo += ` · indo a ${d.velocidadeAtual} km/h`;
    out.push(Object.assign({ proto:d.protocolo, nomen:d.rota, origem:d.origem, destino:d.destino, fonte:'ETD' }, row));
  });
  out.sort((a,b) => b.sev - a.sev);
  return out;
}
function gestaoJump(jump){
  const [tab, val] = (jump||'').split('-');
  if(tab === 'etd'){
    filters.etd.banda = []; filters.etd.parados = [];
    if(val === 'vermelho') filters.etd.banda = ['vermelho'];
    else if(val === 'amarelo') filters.etd.banda = ['amarelo'];
    else if(val === 'parados') filters.etd.parados = ['1'];
    activateTab('etd'); refreshEtd(); syncFilterUI('etd');
  } else if(tab === 'eta'){
    const red = (DASHBOARD_DATA.eta || []).find(d => d.classificacao === 'vermelho');
    filters.eta.classe = (val === 'vermelho' && red) ? [red.classificacaoTexto] : [];
    activateTab('eta'); refreshEta(); syncFilterUI('eta');
  }
}
const _gxSearch = { 'gx-eta':'', 'gx-risco':'', 'gx-ok':'', 'gx-posto':'' };
const _gxDest   = { 'gx-eta':'', 'gx-risco':'', 'gx-ok':'', 'gx-posto':'' };
const _gxLast   = {};   // últimas linhas filtradas de cada tabela (pro export)
function _gxMatch(d, term){ if(!term) return true; const t=String(term).toLowerCase(); return [d.protocolo,d.rota,d.placa,d.origem,d.destino,d.statusSM,d.riscoTexto].some(x=>String(x||'').toLowerCase().includes(t)); }
// aplica busca textual + filtro de destino
function _gxRows(key, rows){
  const dest = _gxDest[key];
  return rows.filter(d => _gxMatch(d, _gxSearch[key]) && (!dest || String(d.destino||'').trim() === dest));
}
// popula o <select> de destino daquela tabela com os destinos existentes nas linhas-fonte
function _gxDestFill(key, rows){
  const sel = document.querySelector(`.gx-dest[data-gx="${key}"]`); if(!sel) return;
  const dests = uniqueSorted(rows.map(d => String(d.destino||'').trim()).filter(Boolean));
  if(_gxDest[key] && !dests.includes(_gxDest[key])) _gxDest[key] = '';   // destino selecionado saiu da lista
  const cur = _gxDest[key];
  sel.innerHTML = `<option value="">Todos os destinos</option>` + dests.map(x => `<option value="${escapeHtml(x)}"${x===cur?' selected':''}>${escapeHtml(x)}</option>`).join('');
}
function _gxFill(key, rows, rowFn, colspan){
  _gxLast[key] = rows;
  const cnt=$('#'+key+'-cnt'); if(cnt) cnt.textContent=rows.length;
  const tb=$('#'+key+'-tbody'); if(!tb) return;
  tb.innerHTML = rows.length ? rows.map(rowFn).join('') : `<tr><td colspan="${colspan}"><div class="empty-state">Nada por aqui. 👍</div></td></tr>`;
}
function _gxEtaRow(d){
  return `<tr data-proto="${escapeHtml(d.protocolo)}" style="cursor:pointer">${protoTd(d.protocolo)}<td class="mono">${escapeHtml(d.rota||'—')}</td><td class="mono">${escapeHtml(d.placa||'—')}</td><td>${escapeHtml(d.origem||'—')}</td><td>${escapeHtml(d.destino||'—')}</td><td>${fmtDateTime(d.horarioMax)}</td><td>${classeBadge(d.classificacao,d.classificacaoTexto)}</td></tr>`;
}
function _gxFaixa(d){
  const cls = d.risco==='vermelho'?'b-vermelho':(d.risco==='amarelo'?'b-amarelo':'b-verde');
  const txt = d.parado ? ('Parado' + (d.paradaHora ? ' · ' + d.paradaHora : '')) : (d.riscoTexto||'—');
  return `<span class="badge ${cls}"><span class="badge-dot"></span>${escapeHtml(txt)}</span>`;
}
function _gxOcorCell(d){
  const oc = (d.ocorrencia && String(d.ocorrencia).trim()) || (d.causaRaiz && String(d.causaRaiz).trim()) || '';
  return oc ? `<span class="ocor-info">${escapeHtml(oc)}</span>` : '<span class="ocor-empty">—</span>';
}
function _gxEtdRowFaixa(d){
  return `<tr class="${d.risco==='vermelho'?'crit':''}" data-proto="${escapeHtml(d.protocolo)}" style="cursor:pointer">${protoTd(d.protocolo)}<td class="mono">${escapeHtml(d.rota||'—')}</td><td class="mono">${escapeHtml(d.placa||'—')}</td><td>${escapeHtml(d.destino||'—')}</td><td>${fmtDateTime(d.etaDestino)}</td><td>${progressCell(d)}</td><td class="num">${d.kmFaltante!=null?d.kmFaltante+' km':'—'}</td><td class="num"><b>${d.kmMedio!=null?d.kmMedio+' km/h':'—'}</b></td><td>${escapeHtml(d.statusSM||'—')}</td><td>${_gxFaixa(d)}</td><td>${_gxOcorCell(d)}</td></tr>`;
}
function _gxEtdRow(d){
  return `<tr data-proto="${escapeHtml(d.protocolo)}" style="cursor:pointer">${protoTd(d.protocolo)}<td class="mono">${escapeHtml(d.rota||'—')}</td><td class="mono">${escapeHtml(d.placa||'—')}</td><td>${escapeHtml(d.destino||'—')}</td><td>${fmtDateTime(d.etaDestino)}</td><td>${progressCell(d)}</td><td class="num">${d.kmFaltante!=null?d.kmFaltante+' km':'—'}</td><td class="num"><b>${d.kmMedio!=null?d.kmMedio+' km/h':'—'}</b></td><td>${escapeHtml(d.statusSM||'—')}</td></tr>`;
}
function _gxPostoRow(d){
  return `<tr class="${d.risco==='vermelho'?'crit':''}" data-proto="${escapeHtml(d.protocolo)}" style="cursor:pointer">${protoTd(d.protocolo)}<td class="mono">${escapeHtml(d.rota||'—')}</td><td class="mono">${escapeHtml(d.placa||'—')}</td><td>${escapeHtml(d.destino||'—')}</td><td>${progressCell(d)}</td><td class="num">${d.kmFaltante!=null?d.kmFaltante+' km':'—'}</td><td class="num"><b>${d.kmMedio!=null?d.kmMedio+' km/h':'—'}</b></td><td><span class="ocor-info">${escapeHtml(d.postoSituacao||'—')}</span></td><td class="num"><b>${d.postoKm!=null?d.postoKm+' km':'—'}</b></td><td>${escapeHtml(d.statusSM||'—')}</td></tr>`;
}
function renderGestao(){
  const etdAll = (DASHBOARD_DATA.etd || []);
  const etd = etdAll.filter(d => !d.finalizada && !d.naoPrioritaria && !d.naoIniciada && !d.divergenciaSM);
  const eta = (DASHBOARD_DATA.eta || []).filter(d => !d.ehXpt);
  const naoBipou = eta.filter(d => d.classificacao === 'cinza').sort((a,b)=> (a.horarioMax?+new Date(a.horarioMax):9e15) - (b.horarioMax?+new Date(b.horarioMax):9e15));
  _gxDestFill('gx-eta', naoBipou); _gxFill('gx-eta', _gxRows('gx-eta', naoBipou), _gxEtaRow, 7);
  const parados = etd.filter(d=>d.parado).length;
  const risco   = etd.filter(d=>d.risco==='amarelo').length;
  const atraso  = etd.filter(d=>d.risco==='vermelho').length;
  const etaAtr  = eta.filter(d=>d.classificacao==='vermelho').length;
  const rs = $('#gestao-resumo');
  if(rs) rs.innerHTML = [
    ['var(--red)','Possível atraso · ETD', atraso, 'etd-vermelho'],
    ['var(--amber)','Em risco · ETD', risco, 'etd-amarelo'],
    ['var(--amber)','Veículos parados', parados, 'etd-parados'],
    ['var(--red)','Chegada atrasada · ETA', etaAtr, 'eta-vermelho'],
    ['var(--grey)','Aguardando bipagem · ETA', naoBipou.length, 'eta'],
    ['var(--green)','Em viagem (prioritárias)', etd.length, 'etd-todos'],
  ].map(([c,l,v,jump])=>`<div class="ca-row gx-jump" data-jump="${jump}"><span class="ca-dot" style="background:${c}"></span><div style="flex:1">${l}</div><b style="font-family:var(--font-num)">${v}</b><span class="gx-arrow">›</span></div>`).join('');
  const _gVerde = etd.filter(d=>d.risco==='verde').length;
  setRibbon('gestao', (atraso>0||parados>0)?'vermelho':(risco>0?'amarelo':'verde'),
    (atraso+parados)>0?`<span class="hl-strong">${atraso+parados}</span> exigindo atenção agora`:(risco>0?`<span class="hl-strong">${risco}</span> em risco`:'Operação sob controle'),
    segBar([{n:_gVerde,color:'var(--green)'},{n:risco,color:'var(--amber)'},{n:atraso,color:'var(--red)'}]),
    statItem('var(--red)','Possível atraso',atraso)+statItem('var(--amber)','Em risco',risco)+statItem('var(--amber)','Parados',parados)+statItem('var(--grey)','Aguard. ETA',naoBipou.length));
  const riscoAtencao = etd.filter(d => d.risco==='vermelho' || d.risco==='amarelo').sort((a,b)=> ((b.risco==='vermelho'?1:0) - (a.risco==='vermelho'?1:0)) || ((b.kmMedio||0)-(a.kmMedio||0)));
  _gxDestFill('gx-risco', riscoAtencao); _gxFill('gx-risco', _gxRows('gx-risco', riscoAtencao), _gxEtdRowFaixa, 11);
  const noPrazo = etd.filter(d => d.risco==='verde' && d.origemATD && String(d.origemATD).trim()).sort((a,b)=>(a.kmMedio||0)-(b.kmMedio||0));  // só rotas que JÁ saíram da origem
  _gxDestFill('gx-ok', noPrazo); _gxFill('gx-ok', _gxRows('gx-ok', noPrazo), _gxEtdRow, 9);
  const posto = etdAll.filter(d => d.postoFiscal && !d.naoIniciada).sort((a,b)=>(a.postoKm==null?1e9:a.postoKm)-(b.postoKm==null?1e9:b.postoKm));
  _gxDestFill('gx-posto', posto); _gxFill('gx-posto', _gxRows('gx-posto', posto), _gxPostoRow, 10);
}
function renderOfensores(){
  const all = buildOfensores();
  const sel = gestaoDestSel;
  const rows = sel ? all.filter(o => destKey(o.destino) === sel) : all;
  const hd = $('#gestao-ofen-head');
  if(hd) hd.innerHTML = sel
    ? `Ofensores em <b>${escapeHtml(sel)}</b> <span class="hint">${rows.length} rota(s)</span> <button class="mini-clear" id="ofen-clear">✕ limpar filtro</button>`
    : `Principais ofensores <span class="hint">${rows.length} rota(s) · clique numa rota para abrir o detalhe</span>`;
  const el = $('#gestao-ofen'); if(!el) return;
  if(!rows.length){ el.innerHTML = `<div class="empty-state" style="padding:18px">Nenhuma rota em atraso${sel?' neste destino':''} agora. 👍</div>`; return; }
  el.innerHTML = rows.map(o => `
    <div class="ofen-row" data-proto="${escapeHtml(o.proto)}">
      <span class="ofen-sev ${o.cls}"></span>
      <div class="ofen-main">
        <div class="ofen-id"><span class="mono">${escapeHtml(o.proto)}</span>${o.nomen?`<span class="ofen-nomen">${escapeHtml(o.nomen)}</span>`:''}<span class="ofen-fonte">${escapeHtml(o.fonte)}</span></div>
        <div class="ofen-trajeto">${escapeHtml(o.origem||'?')} <span class="arr">→</span> ${escapeHtml(o.destino||'?')}</div>
        <div class="ofen-motivo">${escapeHtml(o.motivo)}</div>
      </div>
      <span class="badge ${o.cls}"><span class="badge-dot"></span>${escapeHtml(o.status)}</span>
    </div>`).join('');
}
// Atrasos por destino, separados por fonte: ETA (chegada) e ETD (viagem).
// Cada um vira uma tabela clicável (clique num destino filtra os ofensores abaixo).
function renderGestaoDest(){
  const ofen = buildOfensores();
  const fill = (arr, tbodyId) => {
    const tb = $('#'+tbodyId); if(!tb) return;
    const by = {};
    arr.forEach(o => { const k = destKey(o.destino); by[k] = (by[k]||0)+1; });
    const pairs = Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,10);
    tb.innerHTML = pairs.length ? pairs.map(([dest,n])=>`
      <tr class="gx-dest-row${gestaoDestSel===dest?' sel':''}" data-dest="${escapeHtml(dest)}">
        <td>${escapeHtml(dest)}</td>
        <td style="text-align:right"><b class="mono">${n}</b></td>
      </tr>`).join('') : `<tr><td colspan="2"><div class="empty-state" style="padding:14px 8px">Sem atrasos.</div></td></tr>`;
  };
  fill(ofen.filter(o => o.fonte === 'ETA'), 'gestao-dest-eta');
  fill(ofen.filter(o => o.fonte === 'ETD'), 'gestao-dest-etd');
}
// Tendência da GESTÃO agora vem do HISTÓRICO REAL (Supabase): pontualidade por dia,
// últimos 14 dias. Fica em cache; recarrega ao abrir a aba (não a cada renderAll).
let _gestaoTrend = null;
async function fetchGestaoTrend(){
  const end = new Date(), start = new Date(); start.setDate(end.getDate() - 13);
  const fmt = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const res = await fetchHistorico(fmt(start), fmt(end));
  if(!res.ok && !res.rows.length) return;
  const fin = res.rows.filter(r => /finaliz/i.test(r.estado||''));
  const byDay = {};
  fin.forEach(r => { if(!r.data) return; if(!byDay[r.data]) byDay[r.data]={n:0,ok:0}; byDay[r.data].n++; if(/no prazo/i.test(r.resultado||'')) byDay[r.data].ok++; });
  const days = Object.keys(byDay).sort();
  _gestaoTrend = { labels: days.map(d=>d.slice(8,10)+'/'+d.slice(5,7)), data: days.map(d=>Math.round(byDay[d].ok/byDay[d].n*100)) };
  renderGestaoTrend();
}
function renderGestaoTrend(){
  const cv = $('#chart-gestao-trend'); if(!cv || typeof Chart==='undefined') return;
  const t = _gestaoTrend;
  destroyChart('gestaoTrend');
  if(!t || !t.labels.length) return;   // ainda carregando do Supabase
  charts.gestaoTrend = new Chart(cv, {
    type:'line',
    data:{ labels:t.labels, datasets:[{ label:'Pontualidade %', data:t.data, borderColor:PALETTE.green, backgroundColor:'rgba(22,163,74,.08)', borderWidth:2, tension:.3, fill:true, spanGaps:true, pointRadius:2 }] },
    options:{ responsive:true, maintainAspectRatio:false,
      scales:{ y:{ min:0, max:100, ticks:{ callback:v=>v+'%' } } },
      plugins:{ legend:{ display:false } } }
  });
}

/* ---- Aba Relatórios (histórico de viagens via Supabase) ---------------- */
let _relPeriodo = '7d';
let _relTipoOp = 'linehaul';    // Line Haul (padrão) × XPT — separa as duas operações
function opDe(r){
  const sv = r.servico || '';
  if(/xpt/i.test(sv)) return 'xpt';
  if(/rev|revers|\.rv|rv\./i.test(sv)) return 'reversa';   // REV / REV.DEV / RV.MP ...
  return 'linehaul';
}
function relTipoMatch(r){ return opDe(r) === _relTipoOp; }
function opLabel(){ return _relTipoOp==='xpt' ? 'XPT' : (_relTipoOp==='reversa' ? 'Reversa' : 'Line Haul'); }
let _relFase = 'etd';           // ETD/viagem (padrão) × ETA/chegada — dentro de LH/XPT
function relFaseMatch(r){
  const f = String(r.fase || 'ETD').toUpperCase();   // registros antigos (sem fase) = ETD
  return _relFase === 'eta' ? (f === 'ETA') : (f !== 'ETA');
}
let _relStart = '', _relEnd = '';
let _relCancMotivo = null;      // filtro do painel de cancelamentos
let _relAtrasoTipo = null;      // filtro de tipo no painel de atrasos
const _relData = { fin: [], canc: [], eta: [] };  // cache do período (filtros sem refetch)
let _relRowSeq = 0; const _relRowMap = {};   // clique numa linha -> detalhe da viagem
function relRowRef(r){ const id = _relRowSeq++; _relRowMap[id] = r; return id; }
function relRangeEfetivo(){
  if(_relPeriodo === 'custom' && _relStart && _relEnd){
    const sd = _relStart.slice(0,10), ed = _relEnd.slice(0,10);   // só a data pro fetch (o timestamp filtra fino)
    return sd <= ed ? { start:sd, end:ed } : { start:ed, end:sd };
  }
  return relRange(_relPeriodo);
}
// Janela fina por horário de CHEGADA (Date). Vale pros botões rápidos (6h/12h/24h) e pro custom com hora.
function relJanela(){
  const h = { '6h':6, '12h':12, '24h':24 }[_relPeriodo];
  if(h) return { ini: new Date(Date.now() - h*3600e3), fim: new Date() };
  if(_relPeriodo === 'custom' && _relStart && _relEnd && (String(_relStart).includes('T') || String(_relEnd).includes('T'))){
    const a = new Date(_relStart), b = new Date(_relEnd);
    if(isNaN(a) || isNaN(b)) return null;
    return (a <= b) ? { ini:a, fim:b } : { ini:b, fim:a };
  }
  return null;
}
// célula "ID da viagem" com selo Protocolo / Travel ID
function relIdCell(r){
  const isRost = r.rostering_id && r.rostering_id !== '0';
  const id = isRost ? r.rostering_id : (r.route_id || '—');
  const tag = isRost ? '<span class="id-tag id-proto">Protocolo</span>' : '<span class="id-tag id-travel">Travel ID</span>';
  return `<span class="mono">${escapeHtml(id)}</span> ${tag}`;
}
async function fetchHistorico(startISO, endISO){
  if(!SUPABASE.url || !SUPABASE.anon) return { ok:false, rows:[] };
  // Colunas SEMPRE existentes + colunas opcionais (adicionadas por migração). Se as opcionais
  // ainda não existem no banco (ou o cache de schema do PostgREST está velho), o select inteiro
  // falharia e o histórico sumiria — por isso caímos pro básico automaticamente.
  const core  = 'rostering_id,route_id,servico,estado,resultado,pacotes,chegada,saida_programada,saida_real,causa_raiz,origem,destino,motivo_cancelamento,trecho,data,fase';
  const extra = ',pre_check_destino,destino_eta,origem_eta,fim_descarga,prazo_descarga';
  const headers = { apikey: SUPABASE.anon, Authorization: 'Bearer ' + SUPABASE.anon };
  async function pull(cols){
    let all = [], offset = 0; const page = 1000;
    const q = `${SUPABASE.url}/rest/v1/viagens_historico?select=${cols}&data=gte.${startISO}&data=lte.${endISO}&order=data.asc`;
    for(;;){
      const r = await fetch(`${q}&limit=${page}&offset=${offset}`, { headers, cache: 'no-store' });
      if(!r.ok) return { ok:false, rows:all, err:r.status };
      const chunk = await r.json();
      all = all.concat(chunk);
      if(chunk.length < page) break;
      offset += page;
      if(offset > 500000) break;
    }
    return { ok:true, rows:all };
  }
  try {
    let res = await pull(core + extra);   // tenta com ETA origem/destino + pré check-in
    if(!res.ok) res = await pull(core);   // coluna nova ausente / schema velho → básico (nunca some)
    if(res && res.rows) res.rows.forEach(r => { r.resultado = resultadoTol(r); });  // tolerância na chegada (ETA/ETD)
    return res;
  } catch(e){ return { ok:false, rows:[], err:'rede' }; }
}
function relRange(key){
  const end = new Date(), start = new Date();
  const horas = { '6h':6, '12h':12, '24h':24 };
  const fmtH = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  if(horas[key]){ start.setDate(end.getDate() - 1); return { start: fmtH(start), end: fmtH(end) }; }  // 2 dias; corte fino é por timestamp
  const dias = { hoje:0, '7d':6, mes:29, tri:89, sem:179, ano:364 };
  start.setDate(end.getDate() - (dias[key] != null ? dias[key] : 6));
  const fmt = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  return { start: fmt(start), end: fmt(end) };
}
function _horaDe(s){ const m = String(s||'').match(/[ T](\d{1,2}):(\d{2})/); return m ? +m[1] : null; }
function _minDe(s){ const m = String(s||'').match(/[ T](\d{1,2}):(\d{2})/); return m ? (+m[1]*60 + +m[2]) : null; }

/* ---- Comparativo de período: mesmo intervalo imediatamente anterior ---- */
let _relPrev = null;
function relPrevRange(start, end){
  const s = new Date(start+'T00:00:00'), e = new Date(end+'T00:00:00');
  const dur = Math.max(0, Math.round((e - s)/86400000));   // duração em dias
  const pe = new Date(s); pe.setDate(s.getDate()-1);        // dia anterior ao início
  const ps = new Date(pe); ps.setDate(pe.getDate()-dur);    // recua a mesma duração
  const fmt = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  return { start: fmt(ps), end: fmt(pe) };
}
function computeRelKpis(rows){
  const fin  = rows.filter(r => /finaliz/i.test(r.estado||'') && relTipoMatch(r) && relFaseMatch(r));
  const canc = rows.filter(r => /cancel/i.test(r.estado||'') && relTipoMatch(r) && relFaseMatch(r));
  const total = fin.length;
  const noPrazo = fin.filter(r => /no prazo/i.test(r.resultado||'')).length;
  const atraso  = fin.filter(r => /atrasad/i.test(r.resultado||'')).length;
  const pacotes = fin.reduce((s,r)=>s+(parseInt(r.pacotes,10)||0),0);
  const infrut  = canc.filter(r => /infrut/i.test(r.motivo_cancelamento||'')).length;
  const _atrNeed = fin.filter(r => /atrasad/i.test(r.resultado||'') && !preCheckinNoPrazo(r));
  const _just = _atrNeed.filter(r => relJustificativa(r)).length;
  const comp = _atrNeed.length ? Math.round(_just/_atrNeed.length*100) : 100;
  const _eta = rows.filter(r => /finaliz/i.test(r.estado||'') && relTipoMatch(r) && (r.fase||'ETD')==='ETA');
  const etaTotal = _eta.length;
  const etaPct = etaTotal ? Math.round(_eta.filter(r=>/no prazo/i.test(r.resultado||'')).length/etaTotal*100) : 0;
  const _sc = fin.map(r=>saidaNoPrazo(r)).filter(v=>v!==null);
  const saidaPct = _sc.length ? Math.round(_sc.filter(Boolean).length/_sc.length*100) : null;
  const pacAtraso = fin.filter(r=>/atrasad/i.test(r.resultado||'')).reduce((s,r)=>s+(parseInt(r.pacotes,10)||0),0);
  return { total, noPrazo, pct: total?Math.round(noPrazo/total*100):0, atraso, pacotes, canc: canc.length, infrut, comp, saidaPct, pacAtraso, etaTotal, etaPct };
}
// Tolerância aplicada às 3 fases (CPT/saída, ETA e ETD chegada): até X min depois do horário
// oficial ainda conta como no prazo. Ex.: oficial 03:00 → 03:19 no prazo, 03:20 atraso.
const TOLERANCIA_MIN = 19;
// Saiu no prazo: saída real <= saída programada + tolerância. null = sem dado pra medir.
function saidaNoPrazo(r){
  const real = parseDateBR(r.saida_real), prog = parseDateBR(r.saida_programada);
  if(!real || !prog) return null;
  return new Date(real).getTime() <= new Date(prog).getTime() + TOLERANCIA_MIN*60000;
}
// Tolerância na CHEGADA (ETA/ETD): só PERDOA atrasos pequenos — nunca transforma "no prazo" em
// atraso (não sobrescreve a avaliação da Base). Se o banco já diz "No prazo", mantém. Se diz
// "Atrasado" mas a chegada real ficou dentro da tolerância do horário oficial (ETA: Origem ETA;
// ETD: destino_eta), resgata pra "No prazo".
function resultadoTol(r){
  if(/no prazo/i.test(r.resultado||'')) return r.resultado;
  const isEta = (r.fase||'ETD')==='ETA';
  if(!isEta && preCheckinNoPrazo(r)) return 'No prazo';   // pré check-in só vale pra ETD (chegada no destino); no ETA usa a bipagem real
  const oficial = parseDateBR(isEta ? r.saida_programada : r.destino_eta);
  const real = parseDateBR(r.chegada);
  if(oficial && real && new Date(real).getTime() <= new Date(oficial).getTime() + TOLERANCIA_MIN*60000) return 'No prazo';
  return r.resultado || '';
}
// Selo ▲▼ do comparativo. opts: pp (pontos %), goodUp (subir é bom), neutral (sem cor de bom/ruim)
function relDelta(cur, prev, opts){
  opts = opts || {};
  if(prev == null) return '';
  let diff, txt;
  if(opts.pp){ diff = cur - prev; txt = Math.abs(diff)+' pp'; }
  else if(prev === 0){ return cur > 0 ? `<span class="rel-delta neu" title="período anterior sem registros">novo</span>` : ''; }
  else { diff = Math.round((cur-prev)/prev*100); txt = Math.abs(diff)+'%'; }
  if(diff === 0) return `<span class="rel-delta flat" title="igual ao período anterior">■ 0</span>`;
  const up = diff > 0;
  const cls = opts.neutral ? 'neu' : ((opts.goodUp ? up : !up) ? 'good' : 'bad');
  return `<span class="rel-delta ${cls}" title="vs período anterior">${up?'▲':'▼'} ${txt}</span>`;
}

let _relCache = { key:'', rows:null, prev:null };   // rows brutos do período (troca de operação re-filtra sem re-buscar)
let _relMesCache = null;                            // mês corrente (projeção) — busca uma vez
async function renderRelatorios(){
  const st = $('#rel-status');
  const { start, end } = relRangeEfetivo();
  const hint = $('#rel-periodo-hint');
  const _jn = relJanela();
  const _fdt = v => { const d=new Date(v); return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`; };
  if(hint) hint.textContent = _jn ? `${_fdt(_jn.ini)} — ${_fdt(_jn.fim)} · por chegada` : `${start.split('-').reverse().join('/')} — ${end.split('-').reverse().join('/')}`;
  const _key = start + '|' + end;
  let res;
  if(_relCache.key === _key && _relCache.rows){
    res = { ok:true, rows:_relCache.rows };   // mesmo período → reusa (troca de operação é instantânea)
  } else {
    if(st) st.textContent = 'Carregando…';
    res = await fetchHistorico(start, end);
    if(res.ok || res.rows.length){ _relCache = { key:_key, rows:res.rows, prev:null }; }
  }
  if(!res.ok && !res.rows.length){
    if(st) st.textContent = '';
    const k = $('#rel-kpis'); if(k) k.innerHTML = `<div class="empty-state" style="padding:36px;grid-column:1/-1">Não consegui ler o histórico agora${res.err?` (erro ${res.err})`:''}. Recarregue em instantes.</div>`;
    return;
  }
  _relData.fin  = res.rows.filter(r => /finaliz/i.test(r.estado||'') && relTipoMatch(r) && relFaseMatch(r));
  _relData.canc = res.rows.filter(r => /cancel/i.test(r.estado||'') && relTipoMatch(r));   // cancelados (todos ETD no dado) — mostrados no bloco ETA
  _relData.eta  = res.rows.filter(r => /finaliz/i.test(r.estado||'') && relTipoMatch(r) && (r.fase||'ETD')==='ETA');   // chegada na origem (pontualidade ETA)
  _relData.desc = res.rows.filter(r => /finaliz/i.test(r.estado||'') && relTipoMatch(r) && (r.fase||'ETD')!=='ETA');   // descarga no destino (registros ETD; ignora o toggle de fase)
  // Janela de HORAS: corte fino pelo timestamp de chegada (o campo data é só data).
  const _jan = relJanela();
  if(_jan){
    const inWin = r => { const t = parseDateBR(r.chegada); if(!t) return false; const dt = new Date(t); return dt >= _jan.ini && dt <= _jan.fim; };
    _relData.fin  = _relData.fin.filter(inWin);
    _relData.canc = _relData.canc.filter(inWin);
    _relData.eta  = _relData.eta.filter(inWin);
    _relData.desc = _relData.desc.filter(inWin);
  }
  _relCancMotivo = null; _relAtrasoTipo = null;
  _relRowSeq = 0; for(const kk in _relRowMap) delete _relRowMap[kk];
  // período anterior (comparativo ▲▼) — não se aplica quando há janela de horário
  _relPrev = null;
  if(!_jan){ try {
    if(!_relCache.prev){ const pr = relPrevRange(start, end); const rp = await fetchHistorico(pr.start, pr.end); if(rp.ok) _relCache.prev = rp.rows; }
    if(_relCache.prev) _relPrev = computeRelKpis(_relCache.prev);
  } catch(e){} }
  // mês corrente (projeção) — fetch independente do período selecionado
  _relMes = null;
  try {
    if(!_relMesCache){
      const now = new Date();
      const mStart = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-01`;
      const fmtD = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      const rm = await fetchHistorico(mStart, fmtD(now));
      if(rm.ok) _relMesCache = rm.rows;
    }
    _relMes = _relMesCache;
  } catch(e){}
  renderRelResumo();
  renderRelCompliance();
  renderRelSeveridade();
  renderRelSaidaPontualidade();
  renderRelProjecao();
  renderRelPareto();
  renderRelCancelamentos();
  renderRelAtrasos();
  renderRelDestinos();
  renderRelRecorrentes();
  renderRelReincidencia();
  renderRelDescarga();
  renderRelCalendar();
}
// ===== Relatório · Descarga no destino (histórico) =====
function renderRelDescarga(){
  const el = document.querySelector('#rel-descarga'); if(!el) return;
  const recs = (_relData && _relData.desc) ? _relData.desc : [];
  // destino final por protocolo (ignora transbordo = destino que é origem de outro trecho)
  const origens = {};
  recs.forEach(r => { const p=_indProto(r); (origens[p]=origens[p]||new Set()).add(String(r.origem||'').trim()); });
  const rows = [];
  recs.forEach(r => {
    const d = String(r.destino||'').trim();
    const s = origens[_indProto(r)];
    if(d && s && s.has(d)) return;                 // transbordo → não é o destino final
    const fim=parseDateBR(r.fim_descarga), prazo=parseDateBR(r.prazo_descarga);
    if(!fim || !prazo) return;                      // sem como medir
    const cheg=parseDateBR(r.chegada), eta=parseDateBR(r.destino_eta);
    const delta=(new Date(fim)-new Date(prazo))/60000;
    const atrasado = delta>0;
    rows.push({ destino:d||'—', atrasado, antecip:(!atrasado && cheg && eta && new Date(cheg)<new Date(eta)), delta, pacotes:Number(r.pacotes)||0 });
  });
  if(!rows.length){ el.innerHTML = `<div class="empty-state" style="padding:26px">Sem dados de descarga no período. Rode o Apps Script atualizado (grava fim/prazo de descarga) e volte aqui.</div>`; return; }
  const total=rows.length, atras=rows.filter(x=>x.atrasado).length, noPrazo=total-atras;
  const taxa=Math.round(noPrazo/total*100);
  const pacAtraso=rows.filter(x=>x.atrasado).reduce((s,x)=>s+x.pacotes,0);
  const ds=rows.map(x=>x.delta).sort((a,b)=>a-b); const med=ds[Math.floor(ds.length/2)];
  const byDest={};
  rows.forEach(x=>{ const v=(byDest[x.destino]=byDest[x.destino]||{t:0,a:0,d:[],p:0}); v.t++; v.d.push(x.delta); if(x.atrasado){v.a++; v.p+=x.pacotes;} });
  const rank=Object.entries(byDest).filter(([,v])=>v.t>=3).map(([k,v])=>{ const dd=v.d.slice().sort((a,b)=>a-b); return {destino:k,total:v.t,atras:v.a,taxa:Math.round(v.a/v.t*100),med:dd[Math.floor(dd.length/2)],pac:v.p}; }).sort((a,b)=>b.taxa-a.taxa||b.total-a.total).slice(0,12);
  el.innerHTML = `
    <div class="rel-2col" style="margin-bottom:14px">
      <div class="comp-box"><div class="comp-big ${taxa>=90?'good':taxa>=70?'warn':'bad'}">${taxa}%</div><div class="comp-sub">${noPrazo} de ${total} descargas no prazo (fim ≤ prazo AB)</div></div>
      <div class="comp-box"><div class="comp-big ${atras?'bad':'good'}">${atras}</div><div class="comp-sub">fora do prazo · ${pacAtraso.toLocaleString('pt-BR')} pacotes impactados</div><div class="comp-gap">desvio mediano ${fmtDelta(med)}</div></div>
    </div>
    <div class="table-wrap"><div class="table-head-bar"><span class="dot" style="background:var(--red)"></span> Destinos que mais atrasam a descarga <span class="cnt">mín. 3 descargas</span></div>
    <div class="table-scroll short"><table>
      <thead><tr><th>Destino</th><th class="num">Descargas</th><th class="num">Atrasadas</th><th class="num">% atraso</th><th class="num">Desvio mediano</th><th class="num">Pacotes atraso</th></tr></thead>
      <tbody>${rank.map(x=>`<tr><td>${escapeHtml(x.destino)}</td><td class="num">${x.total}</td><td class="num">${x.atras}</td><td class="num">${x.taxa}%</td><td class="num">${fmtDelta(x.med)}</td><td class="num">${x.pac.toLocaleString('pt-BR')}</td></tr>`).join('')}</tbody>
    </table></div></div>`;
}
// ocorrência em sistema (aba Ocorrências) pelo protocolo; senão a causa raiz do histórico
function relJustificativa(r){
  const o = OCOR_INDEX[String(r.rostering_id||'').trim()];
  if(o) return o;
  const c = (r.causa_raiz||'').trim();
  return fixMojibake(c) || '';
}
// ===== Expandir indicador: modal com o detalhamento das linhas que compõem o número =====
function _indBadge(cls,txt){ return `<span class="badge ${cls}"><span class="badge-dot"></span>${txt}</span>`; }
function _indOcor(r){ const j=relJustificativa(r); return j?`<span class="ocor-info">${escapeHtml(j)}</span>`:'<span class="ocor-empty">sem ocorrência</span>'; }
function _indResult(r){ return /atrasad/i.test(r.resultado||'') ? _indBadge('b-vermelho','Atrasado') : _indBadge('b-verde', r.resultado||'No prazo'); }
let _indBack = null;   // função pra voltar do detalhe da rota pro modal anterior
function _indProto(r){ return String(r.rostering_id && r.rostering_id!=='0' ? r.rostering_id : (r.route_id||'')); }
// Clique numa linha do modal → detalhe COMPLETO da rota: todos os trechos e fases, com todos os horários.
function openRotaHist(proto){
  const recs = (_relMes||[]).filter(r => _indProto(r)===String(proto) || String(r.rostering_id)===String(proto) || String(r.route_id)===String(proto));
  recs.sort((a,b)=> String(a.fase||'ETD').localeCompare(String(b.fase||'ETD')) || String(a.trecho||'').localeCompare(String(b.trecho||'')));
  const nome = (recs[0] && recs[0].servico) || '';
  const t=document.querySelector('#ind-modal-title'); if(t) t.textContent=`Rota ${proto}${nome?' · '+nome:''} · ${recs.length} registro(s)`;
  const tabs=document.querySelector('#ind-modal-tabs'); if(tabs) tabs.innerHTML = `<button class="ind-tab" onclick="if(typeof _indBack==='function')_indBack()">‹ voltar</button>`;
  const cols=['Fase','Trecho','Origem → Destino','Saída prog.','Saída real','Chegada real','ETA destino','Pré check-in','Pacotes','Resultado','Ocorrência'];
  const cell=r=>`<td><b>${r.fase||'ETD'}</b></td><td>${escapeHtml(r.trecho||'—')}</td><td class="mono">${escapeHtml(r.origem||'?')} → ${escapeHtml(r.destino||'?')}</td><td>${fmtHora(r.saida_programada)}</td><td>${fmtHora(r.saida_real)}</td><td>${fmtHora(r.chegada)}</td><td>${fmtHora(r.destino_eta)}</td><td>${fmtHora(r.pre_check_destino)}</td><td class="num">${r.pacotes!=null?Number(r.pacotes).toLocaleString('pt-BR'):'—'}</td><td>${_indResult(r)}</td><td>${_indOcor(r)}</td>`;
  const tb=document.querySelector('#ind-modal-table');
  if(tb) tb.innerHTML = recs.length ? `<thead><tr>${cols.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${recs.map(r=>`<tr>${cell(r)}</tr>`).join('')}</tbody>` : `<tbody><tr><td><div class="empty-state" style="padding:24px">Sem registros no mês pra ${escapeHtml(String(proto))}.</div></td></tr></tbody>`;
  const ov=document.querySelector('#ind-modal'); if(ov && ov.style.display!=='flex'){ ov.style.display='flex'; document.body.style.overflow='hidden'; requestAnimationFrame(()=>ov.classList.add('open')); }
}
const IND_CFG = {
  saida: {
    titulo: 'Pontualidade de saída',
    cols: ['Identificação','Nomenclatura','Tipo','Saída programada (CPT)','Saída real','Saída','Ocorrência'],
    rows: () => _relData.fin.filter(r => saidaNoPrazo(r) !== null).sort((a,b)=>(saidaNoPrazo(a)?1:0)-(saidaNoPrazo(b)?1:0)),
    cell: r => `<td>${relIdCell(r)}</td><td class="mono">${escapeHtml(r.servico||'—')}</td><td>${escapeHtml(tipoRota(r.servico))}</td><td>${fmtHora(r.saida_programada)}</td><td>${fmtHora(r.saida_real)}</td><td>${saidaNoPrazo(r)?_indBadge('b-verde','No prazo'):_indBadge('b-vermelho','Atrasado')}</td><td>${_indOcor(r)}</td>`
  },
  projecao: {
    titulo: 'Projeção do SLA do mês',
    cols: ['Identificação','Nomenclatura','Tipo','Destino','Chegada','Resultado','Ocorrência'],
    rows: () => (_relMes||[]).filter(r => /finaliz/i.test(r.estado||'') && relTipoMatch(r) && relFaseMatch(r)).sort((a,b)=>(/atrasad/i.test(a.resultado||'')?0:1)-(/atrasad/i.test(b.resultado||'')?0:1)),
    cell: r => `<td>${relIdCell(r)}</td><td class="mono">${escapeHtml(r.servico||'—')}</td><td>${escapeHtml(tipoRota(r.servico))}</td><td>${escapeHtml(r.destino||'—')}</td><td>${fmtHora(r.chegada)}</td><td>${_indResult(r)}</td><td>${_indOcor(r)}</td>`
  },
  compliance: {
    titulo: 'Compliance de ocorrência — atrasos que precisam de justificativa',
    cols: ['Identificação','Nomenclatura','Tipo','Resultado','Ocorrência'],
    rows: () => _relData.fin.filter(r => /atrasad/i.test(r.resultado||'') && !preCheckinNoPrazo(r)).sort((a,b)=>(relJustificativa(a)?1:0)-(relJustificativa(b)?1:0)),
    cell: r => `<td>${relIdCell(r)}</td><td class="mono">${escapeHtml(r.servico||'—')}</td><td>${escapeHtml(tipoRota(r.servico))}</td><td>${_indResult(r)}</td><td>${_indOcor(r)}</td>`
  },
  severidade: {
    titulo: 'Severidade do atraso',
    cols: ['Identificação','Nomenclatura','Tipo','Atraso','Chegada','ETA destino','Ocorrência'],
    rows: () => _relData.fin.filter(r => /atrasad/i.test(r.resultado||'') && atrasoMinutos(r)!=null && atrasoMinutos(r)>0).sort((a,b)=>atrasoMinutos(b)-atrasoMinutos(a)),
    cell: r => `<td>${relIdCell(r)}</td><td class="mono">${escapeHtml(r.servico||'—')}</td><td>${escapeHtml(tipoRota(r.servico))}</td><td class="mono">${_fmtMin(atrasoMinutos(r))}</td><td>${fmtHora(r.chegada)}</td><td>${fmtHora(r.destino_eta)}</td><td>${_indOcor(r)}</td>`
  }
};
function openProjecaoFase(fase){
  const isEta = fase==='ETA';
  const rows = (_relMes||[]).filter(r => /finaliz/i.test(r.estado||'') && relTipoMatch(r) && (isEta ? (r.fase||'ETD')==='ETA' : (r.fase||'ETD')!=='ETA'))
    .sort((a,b)=>(/atrasad/i.test(a.resultado||'')?0:1)-(/atrasad/i.test(b.resultado||'')?0:1));
  const cols = isEta ? ['Identificação','Nomenclatura','Tipo','Origem','ETA origem (oficial)','Chegada real','Resultado','Ocorrência']
                     : ['Identificação','Nomenclatura','Tipo','Destino','ETA destino (oficial)','Chegada real','Resultado','Ocorrência'];
  const cell = r => {
    const oficial = isEta ? r.saida_programada : r.destino_eta;   // ETA: Origem ETA (saida_programada do registro ETA); ETD: destino_eta
    const local   = isEta ? r.origem : r.destino;
    return `<td>${relIdCell(r)}</td><td class="mono">${escapeHtml(r.servico||'—')}</td><td>${escapeHtml(tipoRota(r.servico))}</td><td>${escapeHtml(local||'—')}</td><td>${fmtHora(oficial)}</td><td>${fmtHora(r.chegada)}</td><td>${_indResult(r)}</td><td>${_indOcor(r)}</td>`;
  };
  const head = '<tr>'+cols.map(c=>`<th>${c}</th>`).join('')+'</tr>';
  const body = rows.length ? rows.map(r=>`<tr class="rel-click" style="cursor:pointer" onclick="openRotaHist('${_indProto(r)}')">${cell(r)}</tr>`).join('') : `<tr><td colspan="${cols.length}"><div class="empty-state" style="padding:24px">Sem registros nesta fase.</div></td></tr>`;
  _indBack = () => openProjecaoFase(fase);
  const t=document.querySelector('#ind-modal-title'); if(t) t.textContent=`Projeção do SLA do mês · ${fase} · ${rows.length.toLocaleString('pt-BR')} viagens`;
  const tb=document.querySelector('#ind-modal-table'); if(tb) tb.innerHTML=`<thead>${head}</thead><tbody>${body}</tbody>`;
  document.querySelectorAll('#ind-modal-tabs .ind-tab').forEach(b=>b.classList.toggle('active', b.dataset.fase===fase));
}
function openIndicador(tipo){
  const tabs = document.querySelector('#ind-modal-tabs');
  if(tipo==='projecao'){
    if(tabs) tabs.innerHTML = `<button class="ind-tab" data-fase="ETA" onclick="openProjecaoFase('ETA')">ETA · origem</button><button class="ind-tab" data-fase="ETD" onclick="openProjecaoFase('ETD')">ETD · destino</button>`;
    const t=document.querySelector('#ind-modal-title'); if(t) t.textContent='Projeção do SLA do mês — escolha a fase';
    const tb=document.querySelector('#ind-modal-table'); if(tb) tb.innerHTML=`<tbody><tr><td><div class="empty-state" style="padding:28px">Escolha a fase acima — ETA (chegada na origem) ou ETD (chegada no destino) — pra ver as viagens.</div></td></tr></tbody>`;
    const ov=document.querySelector('#ind-modal'); if(ov){ ov.style.display='flex'; document.body.style.overflow='hidden'; requestAnimationFrame(()=>ov.classList.add('open')); }
    return;
  }
  if(tabs) tabs.innerHTML='';
  const cfg = IND_CFG[tipo]; if(!cfg) return;
  const rows = cfg.rows();
  const head = '<tr>' + cfg.cols.map(c=>`<th>${c}</th>`).join('') + '</tr>';
  const body = rows.length ? rows.map(r=>`<tr class="rel-click" style="cursor:pointer" onclick="openRotaHist('${_indProto(r)}')">${cfg.cell(r)}</tr>`).join('') : `<tr><td colspan="${cfg.cols.length}"><div class="empty-state" style="padding:24px">Sem registros no período.</div></td></tr>`;
  _indBack = () => openIndicador(tipo);
  const t = document.querySelector('#ind-modal-title'); if(t) t.textContent = `${cfg.titulo} · ${rows.length.toLocaleString('pt-BR')} linha${rows.length!==1?'s':''}`;
  const tb = document.querySelector('#ind-modal-table'); if(tb) tb.innerHTML = `<thead>${head}</thead><tbody>${body}</tbody>`;
  const ov = document.querySelector('#ind-modal'); if(ov){ ov.style.display='flex'; document.body.style.overflow='hidden'; requestAnimationFrame(()=>ov.classList.add('open')); }
}
function closeIndicador(){ const ov=document.querySelector('#ind-modal'); if(ov){ ov.classList.remove('open'); document.body.style.overflow=''; setTimeout(()=>{ if(!ov.classList.contains('open')) ov.style.display='none'; },200); } }
function renderRelResumo(){
  const fin = _relData.fin, canc = _relData.canc;
  const total   = fin.length;
  const noPrazo = fin.filter(r => /no prazo/i.test(r.resultado||'')).length;
  const atraso  = fin.filter(r => /atrasad/i.test(r.resultado||'')).length;
  const pacotes = fin.reduce((s,r) => s + (parseInt(r.pacotes,10)||0), 0);
  const pct = total ? Math.round(noPrazo/total*100) : 0;
  const eta = _relData.eta || [];
  const etaTotal = eta.length;
  const etaNoPrazo = eta.filter(r => /no prazo/i.test(r.resultado||'')).length;
  const etaPct = etaTotal ? Math.round(etaNoPrazo/etaTotal*100) : 0;
  const infrut = canc.filter(r => /infrut/i.test(r.motivo_cancelamento||'')).length;
  const prog = total + canc.length;
  const taxaCanc = prog ? Math.round(canc.length/prog*100) : 0;
  const mediaPac = total ? Math.round(pacotes/total) : 0;
  const st = $('#rel-status'); if(st) st.textContent = `${total.toLocaleString('pt-BR')} finalizadas · ${canc.length.toLocaleString('pt-BR')} canceladas`;
  const P = _relPrev;
  const _pacAtr = fin.filter(r=>/atrasad/i.test(r.resultado||'')).reduce((sm,r)=>sm+(parseInt(r.pacotes,10)||0),0);
  const k = $('#rel-kpis');
  if(k) k.innerHTML = [
    ['k-total','Finalizadas', total.toLocaleString('pt-BR'), 'viagens concluídas (ETD)', 'pont', (P&&P.total>0)?relDelta(total, P.total, {neutral:true}):''],
    ['k-green','Pontualidade ETA', etaPct+'%', `${etaNoPrazo.toLocaleString('pt-BR')} chegaram na origem no prazo`, '', (P&&P.etaTotal>0)?relDelta(etaPct, P.etaPct, {pp:true, goodUp:true}):''],
    ['k-green','Pontualidade ETD', pct+'%', `${noPrazo.toLocaleString('pt-BR')} chegaram no destino no prazo`, 'pont', (P&&P.total>0)?relDelta(pct, P.pct, {pp:true, goodUp:true}):''],
    ['k-red','Atrasadas', atraso.toLocaleString('pt-BR'), total?Math.round(atraso/total*100)+'% das finalizadas (ETD)':'', 'atraso', (P&&P.total>0)?relDelta(atraso, P.atraso, {goodUp:false}):''],
    ['k-blue','Pacotes', pacotes.toLocaleString('pt-BR'), `${mediaPac.toLocaleString('pt-BR')}/viagem (ETD)`, '', (P&&P.total>0)?relDelta(pacotes, P.pacotes, {neutral:true}):''],
    ['k-amber','Pacotes em atraso', _pacAtr.toLocaleString('pt-BR'), pacotes?Math.round(_pacAtr/pacotes*100)+'% do volume (ETD)':'', 'atraso', (P&&P.pacAtraso!=null)?relDelta(_pacAtr, P.pacAtraso, {goodUp:false}):''],
    ['k-grey','Canceladas', canc.length.toLocaleString('pt-BR'), taxaCanc+'% do programado · fase ETA', 'canc', (P&&P.total>0)?relDelta(canc.length, P.canc, {goodUp:false}):''],
    ['k-red','Infrutíferas', infrut.toLocaleString('pt-BR'), (canc.length?Math.round(infrut/canc.length*100)+'% dos cancelamentos':'sem cancelamento')+' · fase ETA', 'infrut', (P&&P.total>0)?relDelta(infrut, P.infrut, {goodUp:false}):''],
  ].map(([c,l,v,s,act,d]) => `<div class="kpi-card ${c} ${act?'clickable':''}"${act?` data-relkpi="${act}"`:''}><div class="kpi-label">${l}</div><div class="kpi-value tabular">${v}</div><div class="kpi-sub">${s}${s&&d?' · ':''}${d||''}</div>${act?'<span class="rel-kpi-go">ver ›</span>':''}</div>`).join('');
  const porHora = new Array(24).fill(0);
  fin.forEach(r => { const h = _horaDe(r.chegada); if(h!=null && h>=0 && h<24) porHora[h]++; });
  let dia=0, noite=0;
  fin.forEach(r => { const m = _minDe(r.saida_programada); if(m==null) return; (m>=390 && m<1110) ? dia++ : noite++; });
  const porDia = {};
  fin.forEach(r => { const d=r.data; if(!d) return; if(!porDia[d]) porDia[d]={n:0,ok:0}; porDia[d].n++; if(/no prazo/i.test(r.resultado||'')) porDia[d].ok++; });
  const dds = Object.keys(porDia).sort();
  const trend = dds.map(d => Math.round(porDia[d].ok/porDia[d].n*100));
  const trendLabels = dds.map(d => d.slice(8,10)+'/'+d.slice(5,7));
  const porTipo = {};
  fin.forEach(r => { const t=tipoRota(r.servico); if(!porTipo[t]) porTipo[t]={n:0,ok:0}; porTipo[t].n++; if(/no prazo/i.test(r.resultado||'')) porTipo[t].ok++; });
  const tipos = Object.entries(porTipo).sort((a,b)=>b[1].n-a[1].n).slice(0,8);
  renderRelCharts({ noPrazo, atraso, porHora, dia, noite, trendLabels, trend, tipos });
}
function renderRelCharts({ noPrazo, atraso, porHora, dia, noite, trendLabels, trend, tipos }){
  if(typeof Chart === 'undefined') return;
  let cv = $('#chart-rel-sla');
  if(cv){ destroyChart('relSla'); charts.relSla = new Chart(cv, { type:'doughnut',
    data:{ labels:['No prazo','Atrasado'], datasets:[{ data:[noPrazo,atraso], backgroundColor:[PALETTE.green,PALETTE.red], borderWidth:0 }] },
    options:{ responsive:true, maintainAspectRatio:false, cutout:'62%',
      onClick:(evt,els)=>{ if(els&&els.length&&els[0].index===1) relKpiAction('atraso'); },
      onHover:(evt,els)=>{ if(evt.native&&evt.native.target) evt.native.target.style.cursor = (els.length&&els[0].index===1)?'pointer':'default'; },
      plugins:{ legend:{ position:'bottom', labels:{ padding:12, usePointStyle:true, pointStyle:'circle' } } } } }); }
  cv = $('#chart-rel-trend');
  if(cv){ destroyChart('relTrend'); charts.relTrend = new Chart(cv, { type:'line',
    data:{ labels:trendLabels||[], datasets:[{ label:'Pontualidade %', data:trend||[], borderColor:PALETTE.green, backgroundColor:'rgba(22,163,74,.08)', borderWidth:2, tension:.3, fill:true, spanGaps:true, pointRadius:2 }] },
    options:{ responsive:true, maintainAspectRatio:false, scales:{ y:{ min:0, max:100, ticks:{ callback:v=>v+'%' } } }, plugins:{ legend:{ display:false } } } }); }
  cv = $('#chart-rel-turno');
  if(cv){ destroyChart('relTurno'); charts.relTurno = new Chart(cv, { type:'doughnut',
    data:{ labels:['Dia · 06:30–18:30','Noite · 18:30–06:30'], datasets:[{ data:[dia,noite], backgroundColor:['#f59e0b','#334155'], borderWidth:0 }] },
    options:{ responsive:true, maintainAspectRatio:false, cutout:'62%', plugins:{ legend:{ position:'bottom', labels:{ padding:12, usePointStyle:true, pointStyle:'circle' } } } } }); }
  cv = $('#chart-rel-tipo');
  if(cv){ destroyChart('relTipo'); const T = tipos||[]; charts.relTipo = new Chart(cv, { type:'bar',
    data:{ labels:T.map(t=>t[0]), datasets:[{ data:T.map(t=>Math.round(t[1].ok/t[1].n*100)), backgroundColor:T.map(t=>{const p=t[1].ok/t[1].n; return p>=.9?PALETTE.green:(p>=.8?PALETTE.amber:PALETTE.red);}), borderRadius:4, borderWidth:0 }] },
    options:{ indexAxis:'y', responsive:true, maintainAspectRatio:false,
      onClick:(evt,els)=>{ if(els&&els.length){ _relAtrasoTipo = T[els[0].index][0]; renderRelAtrasos(); relFlash('#rel-atr-panel'); } },
      onHover:(evt,els)=>{ if(evt.native&&evt.native.target) evt.native.target.style.cursor = els.length?'pointer':'default'; },
      scales:{ x:{ min:0, max:100, ticks:{ callback:v=>v+'%' } } }, plugins:{ legend:{ display:false }, tooltip:{ callbacks:{ label:(c)=>`${c.parsed.x}% no prazo · ${T[c.dataIndex][1].n} viagens` } } } } }); }
  cv = $('#chart-rel-hora');
  if(cv){ destroyChart('relHora'); charts.relHora = new Chart(cv, { type:'bar',
    data:{ labels:Array.from({length:24}, (_,h)=>String(h).padStart(2,'0')+'h'), datasets:[{ data:porHora, backgroundColor:PALETTE.amber, borderRadius:3, borderWidth:0 }] },
    options:{ responsive:true, maintainAspectRatio:false, scales:{ y:{ beginAtZero:true, ticks:{ precision:0 } } }, plugins:{ legend:{ display:false }, tooltip:{ callbacks:{ label:(c)=>`${c.parsed.y} finalizadas` } } } } }); }
}
function tipoRota(s){
  // tipo oficial da aba Origem-destino (col H → col I)
  const t = TIPO_INDEX[normKey(s)];
  if(t) return t;
  // fallback por palavra-chave (rota nova ainda sem cadastro do tipo)
  const u = String(s||'').toUpperCase();
  if(/XPT/.test(u)) return 'XPT';
  if(/REVERS|\.REV|REV\./.test(u)) return 'Reversa';
  if(/DEV/.test(u)) return 'Devolução';
  if(/VEN/.test(u)) return 'Entrega';
  return '—';
}
// Cancelamentos: lista de motivos clicável ↔ tabela filtrada (voltar pra lista)
function renderRelCancelamentos(){
  const canc = _relData.canc;
  const cnt = $('#rel-canc-cnt'); if(cnt) cnt.textContent = canc.length;
  const head = $('#rel-canc-head'), mv = $('#rel-motivos'), tw = $('#rel-canc-tablewrap');
  if(!_relCancMotivo){
    const motivos = {}; canc.forEach(r => { const m=(r.motivo_cancelamento||'').trim()||'(sem motivo)'; motivos[m]=(motivos[m]||0)+1; });
    const top = Object.entries(motivos).sort((a,b)=>b[1]-a[1]);
    if(head) head.innerHTML = `Cancelamentos por motivo <span class="hint">clique num motivo pra ver as viagens</span>`;
    if(mv){ mv.style.display=''; mv.innerHTML = top.length ? top.map(([m,n])=>{ const inf=/infrut/i.test(m); return `<div class="ca-row rel-motivo-row" data-motivo="${escapeHtml(m)}"><span class="ca-dot" style="background:${inf?'var(--red)':'var(--grey)'}"></span><div style="flex:1">${escapeHtml(m)}</div><b style="font-family:var(--font-num)${inf?';color:var(--red)':''}">${n}</b><span class="gx-arrow">›</span></div>`; }).join('') : `<div class="empty-state" style="padding:14px">Nenhum cancelamento no período. 👍</div>`; }
    if(tw) tw.style.display='none';
  } else {
    const infMode = _relCancMotivo === '__infrut__';
    const rows = infMode ? canc.filter(r => /infrut/i.test(r.motivo_cancelamento||''))
                         : canc.filter(r => ((r.motivo_cancelamento||'').trim()||'(sem motivo)') === _relCancMotivo);
    const titulo = infMode ? 'Infrutíferas' : _relCancMotivo;
    if(head) head.innerHTML = `<button class="rel-back" id="rel-canc-back">‹ voltar aos motivos</button> · <b>${escapeHtml(titulo)}</b> <span class="hint">${rows.length} viagem(ns)</span>`;
    if(mv) mv.style.display='none';
    if(tw){ tw.style.display='';
      const tb = $('#rel-canc-tbody');
      if(tb) tb.innerHTML = rows.map(r=>`<tr class="rel-click ${/infrut/i.test(r.motivo_cancelamento||'')?'crit':''}" data-rid="${relRowRef(r)}"><td>${relIdCell(r)}</td><td class="mono">${escapeHtml(r.servico||'—')}</td><td>${escapeHtml(tipoRota(r.servico))}</td><td>${escapeHtml(r.destino||'—')}</td></tr>`).join('') || `<tr><td colspan="4"><div class="empty-state">Sem viagens.</div></td></tr>`;
    }
  }
}
// Atrasos: tabela das viagens atrasadas, com filtro por tipo e justificativa da ocorrência em sistema
function renderRelAtrasos(){
  let atras = _relData.fin.filter(r => /atrasad/i.test(r.resultado||''));
  const tipos = {}; atras.forEach(r=>{const t=tipoRota(r.servico); tipos[t]=(tipos[t]||0)+1;});
  const chips = $('#rel-atr-chips');
  if(chips){ const tt=Object.entries(tipos).sort((a,b)=>b[1]-a[1]);
    chips.innerHTML = `<button class="rel-chip ${!_relAtrasoTipo?'active':''}" data-tipo="">Todos <b>${atras.length}</b></button>` + tt.map(([t,n])=>`<button class="rel-chip ${_relAtrasoTipo===t?'active':''}" data-tipo="${escapeHtml(t)}">${escapeHtml(t)} <b>${n}</b></button>`).join(''); }
  if(_relAtrasoTipo) atras = atras.filter(r => tipoRota(r.servico) === _relAtrasoTipo);
  const cnt = $('#rel-atr-cnt'); if(cnt) cnt.textContent = atras.length;
  const tb = $('#rel-atr-tbody');
  if(tb) tb.innerHTML = atras.length ? atras.map(r=>{ const j=relJustificativa(r); return `<tr class="rel-click" data-rid="${relRowRef(r)}"><td>${relIdCell(r)}</td><td class="mono">${escapeHtml(r.servico||'—')}</td><td>${escapeHtml(tipoRota(r.servico))}</td><td>${escapeHtml(r.destino||'—')}</td><td>${j?`<span class="ocor-alert">${escapeHtml(j)}</span>`:'<span class="ocor-empty">sem ocorrência em sistema</span>'}</td></tr>`; }).join('') : `<tr><td colspan="5"><div class="empty-state">Nenhuma viagem atrasada no período. 👍</div></td></tr>`;
}
// Destinos: volume + pontualidade por destino (top 10)
function renderRelDestinos(){
  const d = {};
  _relData.fin.forEach(r => { const k=(r.destino||'—'); if(!d[k]) d[k]={n:0,at:0}; d[k].n++; if(/atrasad/i.test(r.resultado||'')) d[k].at++; });
  const top = Object.entries(d).sort((a,b)=>b[1].n-a[1].n).slice(0,10);
  const tb = $('#rel-dest-tbody');
  if(tb) tb.innerHTML = top.length ? top.map(([dest,o])=>{ const p=Math.round((o.n-o.at)/o.n*100); const cls=p>=90?'b-verde':(p>=80?'b-amarelo':'b-vermelho'); return `<tr class="rel-click" data-dest="${escapeHtml(dest)}"><td>${escapeHtml(dest)}</td><td class="mono">${o.n}</td><td class="mono">${o.at}</td><td><span class="badge ${cls}"><span class="badge-dot"></span>${p}%</span></td></tr>`; }).join('') : `<tr><td colspan="4"><div class="empty-state">Sem dados.</div></td></tr>`;
}
// === Compliance de ocorrência: % de atrasos justificados (mesmo escopo da tabela de cobrança) ===
function renderRelCompliance(){
  const atr = _relData.fin.filter(r => /atrasad/i.test(r.resultado||'') && !preCheckinNoPrazo(r));
  const total = atr.length;
  const just  = atr.filter(r => relJustificativa(r)).length;
  const pct   = total ? Math.round(just/total*100) : 100;
  const el = document.querySelector('#rel-comp-kpi');
  if(el){
    const cls = pct>=90?'good':(pct>=70?'warn':'bad');
    const P = _relPrev;
    const delta = (P && P.comp!=null) ? relDelta(pct, P.comp, {pp:true, goodUp:true}) : '';
    el.innerHTML = `<div class="comp-big ${cls}">${pct}% ${delta}</div>`
      + `<div class="comp-sub">${just.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')} atrasos com justificativa</div>`
      + `<div class="comp-gap">${(total-just).toLocaleString('pt-BR')} ainda sem ocorrência</div>`;
  }
  const porDia = {};
  atr.forEach(r => { const d=r.data; if(!d) return; if(!porDia[d]) porDia[d]={n:0,j:0}; porDia[d].n++; if(relJustificativa(r)) porDia[d].j++; });
  const dds = Object.keys(porDia).sort();
  const trend = dds.map(d => Math.round(porDia[d].j/porDia[d].n*100));
  const labels = dds.map(d => d.slice(8,10)+'/'+d.slice(5,7));
  const cv = document.querySelector('#chart-rel-compliance');
  if(cv && typeof Chart!=='undefined'){ destroyChart('relComp'); charts.relComp = new Chart(cv, { type:'line',
    data:{ labels, datasets:[{ label:'% justificado', data:trend, borderColor:PALETTE.green, backgroundColor:'rgba(22,163,74,.08)', borderWidth:2, tension:.3, fill:true, spanGaps:true, pointRadius:2 }] },
    options:{ responsive:true, maintainAspectRatio:false, scales:{ y:{ min:0, max:100, ticks:{ callback:v=>v+'%' } } }, plugins:{ legend:{ display:false }, tooltip:{ callbacks:{ label:c=>`${c.parsed.y}% justificado` } } } } }); }
}
// === Severidade do atraso: minutos de atraso e distribuição (sobre quem tem horário) ===
function atrasoMinutos(r){
  const chegada = parseDateBR(r.chegada);
  const prazo = (String(r.fase||'ETD').toUpperCase()==='ETA') ? parseDateBR(r.saida_programada) : parseDateBR(r.destino_eta);
  if(!chegada || !prazo) return null;
  return Math.round((new Date(chegada) - new Date(prazo))/60000);
}
function _fmtMin(m){ return m>=60 ? (Math.floor(m/60)+'h'+String(m%60).padStart(2,'0')) : (m+' min'); }
function renderRelSeveridade(){
  const atr  = _relData.fin.filter(r => /atrasad/i.test(r.resultado||''));
  const mins = atr.map(atrasoMinutos).filter(m => m!=null && m>0).sort((a,b)=>a-b);
  const cobertura = atr.length ? Math.round(mins.length/atr.length*100) : 0;
  // mediana (atraso típico) — robusta a outliers de viagens muito longas; média distorce
  const mediana = mins.length ? mins[Math.floor(mins.length/2)] : 0;
  const pior    = mins.length ? mins[mins.length-1] : 0;
  const buckets = [0,0,0,0];  // <15 · 15-60 · 1-3h · >3h
  mins.forEach(m => { if(m<15) buckets[0]++; else if(m<60) buckets[1]++; else if(m<180) buckets[2]++; else buckets[3]++; });
  const el = document.querySelector('#rel-sev-kpi');
  if(el){
    el.innerHTML = mins.length
      ? `<div class="comp-big">${_fmtMin(mediana)}</div>`
        + `<div class="comp-sub">atraso típico (mediana) · ${mins.length.toLocaleString('pt-BR')} de ${atr.length.toLocaleString('pt-BR')} atrasos com horário</div>`
        + `<div class="comp-gap">pior caso ${_fmtMin(pior)} · cobertura ${cobertura}%</div>`
      : `<div class="comp-sub" style="padding:22px 0">Sem atrasos com horário de chegada e ETA no período pra medir severidade.</div>`;
  }
  const cv = document.querySelector('#chart-rel-severidade');
  if(cv && typeof Chart!=='undefined'){ destroyChart('relSev'); charts.relSev = new Chart(cv, { type:'bar',
    data:{ labels:['< 15 min','15–60 min','1–3 h','> 3 h'], datasets:[{ data:buckets, backgroundColor:['#16a34a','#ea9a00','#f97316','#D40511'], borderRadius:4, borderWidth:0 }] },
    options:{ responsive:true, maintainAspectRatio:false, scales:{ y:{ beginAtZero:true, ticks:{ precision:0 } } }, plugins:{ legend:{ display:false }, tooltip:{ callbacks:{ label:c=>`${c.parsed.y} atrasos` } } } } }); }
}
// Extrai os motivos de uma justificativa: "SGO1→BRXGO1: Atraso no carregamento · ...: X, Y"
// -> ['Atraso no carregamento','X','Y']. Também aceita texto simples (causa raiz).
function _motivosDe(justStr){
  if(!justStr) return [];
  const out = [];
  String(justStr).split('·').forEach(seg => {
    let part = seg.trim(); if(!part) return;
    const ci = part.indexOf(':');
    if(ci >= 0) part = part.slice(ci + 1);   // remove o rótulo do trecho
    part.split(',').forEach(x => { const t = x.trim(); if(t) out.push(t); });
  });
  return out;
}
// === Pareto dos MOTIVOS dos atrasos (80/20) — vem da ocorrência; normaliza acento/caixa ===
function renderRelPareto(){
  const atr = _relData.fin.filter(r => /atrasad/i.test(r.resultado||''));
  const grupos = {};
  atr.forEach(r => {
    _motivosDe(relJustificativa(r)).forEach(m => {
      const raw = fixMojibake(m.trim()); if(!raw) return;
      const key = normKey(raw) || raw.toLowerCase();
      if(!grupos[key]) grupos[key] = { label: raw, n:0 };
      grupos[key].n++;
    });
  });
  const arr = Object.values(grupos).sort((a,b)=>b.n-a.n);
  const totalCausa = arr.reduce((sm,g)=>sm+g.n,0);
  const top = arr.slice(0,10);
  let acc = 0;
  const cum = top.map(g => { acc += g.n; return totalCausa ? Math.round(acc/totalCausa*100) : 0; });
  const st = document.querySelector('#rel-pareto-status');
  if(st) st.textContent = totalCausa ? `${totalCausa.toLocaleString('pt-BR')} motivos registrados nas ocorrências` : 'nenhum motivo de atraso registrado no período';
  const cv = document.querySelector('#chart-rel-pareto');
  if(cv && typeof Chart!=='undefined'){ destroyChart('relPareto'); charts.relPareto = new Chart(cv, {
    data:{ labels: top.map(g => g.label.length>32 ? g.label.slice(0,30)+'…' : g.label), datasets:[
      { type:'bar',  label:'Atrasos',      data: top.map(g=>g.n), backgroundColor:PALETTE.red, borderRadius:4, borderWidth:0, yAxisID:'y', order:2 },
      { type:'line', label:'% acumulado',  data: cum, borderColor:'#334155', backgroundColor:'#334155', borderWidth:2, tension:.2, pointRadius:3, yAxisID:'y1', order:1 }
    ]},
    options:{ responsive:true, maintainAspectRatio:false,
      scales:{ y:{ beginAtZero:true, position:'left', ticks:{ precision:0 } }, y1:{ beginAtZero:true, max:100, position:'right', grid:{ drawOnChartArea:false }, ticks:{ callback:v=>v+'%' } } },
      plugins:{ legend:{ display:true, position:'bottom', labels:{ usePointStyle:true, pointStyle:'circle', padding:12 } },
        tooltip:{ callbacks:{ label:c=> c.dataset.type==='line' ? `${c.parsed.y}% acumulado` : `${c.parsed.y} atrasos` } } } }
  }); }
}
// Item de rota atrasada (identificação + trecho + ocorrência) — usado nos detalhes
function relAtrasoItem(r){
  const isRost = r.rostering_id && r.rostering_id !== '0';
  const id  = isRost ? r.rostering_id : (r.route_id || '—');
  const tag = isRost ? 'Protocolo' : 'Travel ID';
  const trecho = (r.origem || r.destino) ? `${r.origem||'?'} → ${r.destino||'?'}` : ((r.trecho||'').trim() || '—');
  const oc = relJustificativa(r) || 'Sem ocorrência registrada';
  const etaDest = parseDateBR(r.destino_eta);
  const etaTxt = etaDest ? ` · <b>ETA destino</b> ${escapeHtml(fmtDateTime(etaDest))}` : '';
  return `<div class="dt-atr">
    <div class="dt-atr-top"><span class="mono">${escapeHtml(id)}</span> <span class="id-tag ${isRost?'id-proto':'id-travel'}">${tag}</span>
      <span class="dt-atr-nom">${escapeHtml(r.servico||'')}${etaTxt}</span></div>
    <div class="dt-atr-tr">${escapeHtml(trecho)}</div>
    <div class="dt-atr-oc">${escapeHtml(oc)}</div>
  </div>`;
}
// Calendário de atrasos — navega por mês/ano, cada dia mostra a contagem; clique abre o detalhe do dia
const MES_NOME = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
let _calY = null, _calM = null;
let _calData = { byDay: {} };
function calNav(dir){
  if(_calY == null){ const n = new Date(); _calY = n.getFullYear(); _calM = n.getMonth(); }
  _calM += (dir === 'next' ? 1 : -1);
  if(_calM > 11){ _calM = 0; _calY++; } else if(_calM < 0){ _calM = 11; _calY--; }
  renderRelCalendar();
}
async function renderRelCalendar(){
  const host = $('#rel-calendar'); if(!host) return;
  if(_calY == null){ const n = new Date(); _calY = n.getFullYear(); _calM = n.getMonth(); }
  const mm = String(_calM+1).padStart(2,'0');
  const lastDay = new Date(_calY, _calM+1, 0).getDate();
  const mStart = `${_calY}-${mm}-01`, mEnd = `${_calY}-${mm}-${String(lastDay).padStart(2,'0')}`;
  const navBar = `<div class="cal-head"><button class="cal-nav" data-cal="prev" type="button">‹</button><div class="cal-title">${MES_NOME[_calM]} ${_calY}</div><button class="cal-nav" data-cal="next" type="button">›</button></div>`;
  host.innerHTML = navBar + `<div class="cal-loading">Carregando…</div>`;
  // alarga o início da busca: viagens que saíram dias antes mas CHEGARAM neste mês entram no dia da chegada
  const ws = new Date(_calY, _calM, 1); ws.setDate(ws.getDate() - 12);
  const wStart = `${ws.getFullYear()}-${String(ws.getMonth()+1).padStart(2,'0')}-${String(ws.getDate()).padStart(2,'0')}`;
  const res = await fetchHistorico(wStart, mEnd);
  const atras = (res.ok ? res.rows : []).filter(r => /finaliz/i.test(r.estado||'') && /atrasad/i.test(r.resultado||'') && relTipoMatch(r) && relFaseMatch(r));
  const byDay = {};
  const prefMes = `${_calY}-${mm}`;
  atras.forEach(r => {
    let d = String(r.chegada||'').slice(0,10);        // agrupa pela CHEGADA (dia em que o atraso se materializou), não pela data da viagem
    if(!/^\d{4}-\d{2}-\d{2}$/.test(d)) d = r.data;     // fallback: data da viagem
    if(!d || d.slice(0,7) !== prefMes) return;         // só dias do mês exibido no calendário
    (byDay[d] = byDay[d] || []).push(r);
  });
  _calData = { byDay };
  let max = 0; Object.values(byDay).forEach(a => { if(a.length > max) max = a.length; });
  const first = new Date(_calY, _calM, 1).getDay();
  const hoje = new Date(); const isMesAtual = (hoje.getFullYear()===_calY && hoje.getMonth()===_calM);
  let html = navBar + '<div class="cal-grid">';
  ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].forEach(d => html += `<div class="cal-dow">${d}</div>`);
  for(let i=0;i<first;i++) html += '<div class="cal-empty"></div>';
  for(let day=1; day<=lastDay; day++){
    const iso = `${_calY}-${mm}-${String(day).padStart(2,'0')}`;
    const n = (byDay[iso]||[]).length;
    const a = n ? (0.15 + 0.85*(n/(max||1))) : 0;
    const strong = n/(max||1) > 0.5;
    const isHoje = isMesAtual && day===hoje.getDate();
    const style = n ? `background:rgba(212,5,17,${a.toFixed(2)});color:${strong?'#fff':'#8a2b2b'}` : '';
    html += `<div class="cal-day${n?' has':''}${isHoje?' hoje':''}" ${n?`data-calday="${iso}" title="${day}/${mm} · ${n} atraso${n!==1?'s':''}"`:''} style="${style}"><span class="cal-num">${day}</span>${n?`<span class="cal-cnt">${n}</span>`:''}</div>`;
  }
  html += '</div><div class="cal-foot">Cada dia mostra os atrasos · clique num dia pra ver as rotas</div>';
  host.innerHTML = html;
}
// Detalhe do dia: rotas atrasadas naquele dia (identificação · trecho · ocorrência)
function openDayDetail(iso){
  const rows = _calData.byDay[iso] || [];
  const dataFmt = iso.split('-').reverse().join('/');
  let html = `<div class="dt-action dt-crit"><span class="dt-action-ttl">Atrasos do dia</span>${rows.length} rota${rows.length!==1?'s':''} atrasada${rows.length!==1?'s':''} em ${dataFmt}</div>`;
  // agrupa por destino (visão rápida) + lista completa
  const byDest = {};
  rows.forEach(r => { const k=(r.destino||'—'); byDest[k]=(byDest[k]||0)+1; });
  const destTop = Object.entries(byDest).sort((a,b)=>b[1]-a[1]);
  if(destTop.length) html += `<div class="dt-sec">Destinos afetados</div>` + destTop.map(([k,v]) => dtField(k, v+' atraso'+(v!==1?'s':''))).join('');
  if(rows.length) html += `<div class="dt-sec">Rotas atrasadas — identificação · trecho · ocorrência</div>` + rows.map(relAtrasoItem).join('');
  else html += `<div class="empty-state" style="padding:16px">Sem atrasos neste dia.</div>`;
  $('#dt-title').textContent = `Atrasos · ${dataFmt}`;
  $('#dt-body').innerHTML = html;
  const ov = $('#detail-overlay'); if(!ov) return;
  ov.style.display = 'flex'; document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => ov.classList.add('open'));
}
// Ofensores recorrentes: destinos com maior TAXA de atraso (mín. de volume), não só volume
let _relMes = null;
// Pontualidade de SAÍDA (origem): % que saiu no prazo. Indicador antecedente do atraso.
function renderRelSaidaPontualidade(){
  const fin = _relData.fin;
  const com = fin.map(r=>saidaNoPrazo(r)).filter(v=>v!==null);
  const total = com.length, noPrazo = com.filter(Boolean).length;
  const pct = total ? Math.round(noPrazo/total*100) : 0;
  const el = document.querySelector('#rel-saida-kpi');
  if(el){
    if(total){
      const cls = pct>=90?'good':(pct>=70?'warn':'bad');
      const P=_relPrev, delta=(P&&P.saidaPct!=null)?relDelta(pct,P.saidaPct,{pp:true,goodUp:true}):'';
      el.innerHTML = `<div class="comp-big ${cls}">${pct}% ${delta}</div>`
        + `<div class="comp-sub">${noPrazo.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')} saíram no prazo (saída real × programada)</div>`
        + `<div class="comp-gap">indicador antecedente — o atraso costuma nascer no pátio</div>`;
    } else el.innerHTML = `<div class="comp-sub" style="padding:22px 0">Sem dado de saída real no período.</div>`;
  }
  const porDia = {};
  fin.forEach(r=>{ const v=saidaNoPrazo(r); if(v===null)return; const d=r.data; if(!d)return; if(!porDia[d])porDia[d]={n:0,ok:0}; porDia[d].n++; if(v)porDia[d].ok++; });
  const dds=Object.keys(porDia).sort();
  const trend=dds.map(d=>Math.round(porDia[d].ok/porDia[d].n*100));
  const labels=dds.map(d=>d.slice(8,10)+'/'+d.slice(5,7));
  const cv=document.querySelector('#chart-rel-saida');
  if(cv && typeof Chart!=='undefined'){ destroyChart('relSaida'); charts.relSaida=new Chart(cv,{type:'line',
    data:{labels,datasets:[{label:'% saiu no prazo',data:trend,borderColor:PALETTE.amber,backgroundColor:'rgba(234,154,0,.08)',borderWidth:2,tension:.3,fill:true,spanGaps:true,pointRadius:2}]},
    options:{responsive:true,maintainAspectRatio:false,scales:{y:{min:0,max:100,ticks:{callback:v=>v+'%'}}},plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>`${c.parsed.y}% saiu no prazo`}}}}});}
}
// Projeção do SLA do mês corrente — acumulado do mês (melhor estimativa se o ritmo se mantém).
function renderRelProjecao(){
  const mes = (_relMes||[]).filter(r => /finaliz/i.test(r.estado||'') && relTipoMatch(r));   // ignora o toggle de fase — cruza ETA e ETD
  const np = r => /no prazo/i.test(r.resultado||'');
  const eta = mes.filter(r => (r.fase||'ETD')==='ETA');
  const etd = mes.filter(r => (r.fase||'ETD')!=='ETA');
  const slaEta = eta.length ? Math.round(eta.filter(np).length/eta.length*100) : null;
  const slaEtd = etd.length ? Math.round(etd.filter(np).length/etd.length*100) : null;
  // Cruzado: por protocolo|trecho, precisa ter as duas fases e estar no prazo nas duas
  const byKey = {}; mes.forEach(r=>{ const k=(r.rostering_id||r.route_id||'')+'|'+(r.trecho||''); if(!byKey[k])byKey[k]={}; if((r.fase||'ETD')==='ETA') byKey[k].eta=np(r); else byKey[k].etd=np(r); });
  const ambos = Object.values(byKey).filter(o=>o.eta!==undefined && o.etd!==undefined);
  const slaCruz = ambos.length ? Math.round(ambos.filter(o=>o.eta&&o.etd).length/ambos.length*100) : null;
  const now = new Date();
  const diasMes = new Date(now.getFullYear(), now.getMonth()+1, 0).getDate();
  const atr = etd.filter(r=>/atrasad/i.test(r.resultado||''));
  const byDest = {}; atr.forEach(r=>{ const k=r.destino||'—'; byDest[k]=(byDest[k]||0)+1; });
  const topDest = Object.entries(byDest).sort((a,b)=>b[1]-a[1]).slice(0,3);
  const impacto = topDest.length
    ? `<div class="proj-impacto"><span class="proj-imp-lbl">Puxando o mês (ETD)</span>${topDest.map(([d,n])=>`<span class="proj-imp-item">${escapeHtml(d)} <b>${n}</b></span>`).join('')}</div>`
    : '';
  const clsFor = pp => pp==null?'':(pp>=90?'good':(pp>=80?'warn':'bad'));
  const stat = (lbl,pp,extra) => `<div class="proj-stat ${extra||''}"><span class="proj-stat-val ${clsFor(pp)}">${pp==null?'—':pp+'%'}</span><span class="proj-stat-lbl">${lbl}</span></div>`;
  const el = document.querySelector('#rel-proj');
  if(el){
    el.innerHTML = (slaEta!=null || slaEtd!=null)
      ? `<div class="proj-tri">${stat('ETA · origem',slaEta)}${stat('ETD · destino',slaEtd)}${stat('Cruzado',slaCruz,'proj-stat-cruz')}</div>`
        + `<div class="comp-gap">SLA acumulado do mês · projeção mantendo o ritmo · dia ${now.getDate()} de ${diasMes}</div>`
        + impacto
      : `<div class="comp-sub" style="padding:22px 0">Sem viagens finalizadas neste mês ainda.</div>`;
  }
}
// Reincidência por ROTA (nomenclatura): rotas que mais atrasam. Complementa ofensores por destino.
function renderRelReincidencia(){
  const host = document.querySelector('#rel-reinc'); if(!host) return;
  const by = {};
  _relData.fin.forEach(r => { const k=(r.servico||'—'); if(!by[k]) by[k]={n:0,at:0}; by[k].n++; if(/atrasad/i.test(r.resultado||'')) by[k].at++; });
  const MIN = 3;
  const rows = Object.entries(by).filter(([k,o])=>o.n>=MIN && o.at>0)
    .map(([k,o])=>({rota:k,n:o.n,at:o.at,taxa:Math.round(o.at/o.n*100)}))
    .sort((a,b)=>b.taxa-a.taxa||b.at-a.at).slice(0,8);
  if(!rows.length){ host.innerHTML = `<div class="empty-state" style="padding:20px">Nenhuma rota com reincidência de atraso (mín. ${MIN} viagens) no período.</div>`; return; }
  host.innerHTML = rows.map(r=>{
    const cls = r.taxa>=50?'b-vermelho':(r.taxa>=25?'b-amarelo':'b-verde');
    return `<div class="rec-row" style="cursor:default"><div class="rec-dest mono" style="font-size:11px">${escapeHtml(r.rota)}</div>
      <div class="rec-bar"><div class="rec-fill" style="width:${Math.max(4,r.taxa)}%"></div></div>
      <div class="rec-meta"><span class="badge ${cls}"><span class="badge-dot"></span>${r.taxa}%</span> <span class="rec-vol">${r.at}/${r.n}</span></div></div>`;
  }).join('');
}
function renderRelRecorrentes(){
  const host = $('#rel-recorrentes'); if(!host) return;
  const by = {};
  _relData.fin.forEach(r => { const k=(r.destino||'—'); if(!by[k]) by[k]={n:0,at:0}; by[k].n++; if(/atrasad/i.test(r.resultado||'')) by[k].at++; });
  const MIN = 5;
  const rows = Object.entries(by)
    .filter(([k,o]) => o.n >= MIN && o.at > 0)
    .map(([k,o]) => ({ dest:k, n:o.n, at:o.at, taxa: Math.round(o.at/o.n*100) }))
    .sort((a,b) => b.taxa - a.taxa || b.at - a.at).slice(0,8);
  if(!rows.length){ host.innerHTML = `<div class="empty-state" style="padding:20px">Nenhum ofensor recorrente (mín. ${MIN} viagens no destino).</div>`; return; }
  host.innerHTML = rows.map(r => {
    const cls = r.taxa>=50 ? 'b-vermelho' : (r.taxa>=25 ? 'b-amarelo' : 'b-verde');
    return `<div class="rec-row" data-dest="${escapeHtml(r.dest)}"><div class="rec-dest">${escapeHtml(r.dest)}</div>
      <div class="rec-bar"><div class="rec-fill" style="width:${Math.max(4,r.taxa)}%"></div></div>
      <div class="rec-meta"><span class="badge ${cls}"><span class="badge-dot"></span>${r.taxa}%</span> <span class="rec-vol">${r.at}/${r.n}</span> <span class="rec-go">›</span></div></div>`;
  }).join('');
}
// Resumo do que está acontecendo num destino (clique numa linha da tabela de destinos)
function openDestDetail(dest){
  const fin  = _relData.fin.filter(r => (r.destino||'—') === dest);
  const canc = _relData.canc.filter(r => (r.destino||'—') === dest);
  const n = fin.length;
  const at = fin.filter(r => /atrasad/i.test(r.resultado||'')).length;
  const noPrazo = n - at;
  const pct = n ? Math.round(noPrazo/n*100) : 0;
  const pac = fin.reduce((s,r)=>s+(parseInt(r.pacotes,10)||0),0);
  const mediaPac = n ? Math.round(pac/n) : 0;
  const infrut = canc.filter(r => /infrut/i.test(r.motivo_cancelamento||'')).length;
  // rotas atrasadas: identificação + trecho + ocorrência (o detalhe completo)
  const atrasadas = fin.filter(r => /atrasad/i.test(r.resultado||''));
  // ocorrências das atrasadas, agrupadas (visão rápida do padrão)
  const ocorMap = {};
  atrasadas.forEach(r => { const j = relJustificativa(r) || 'Sem ocorrência registrada'; ocorMap[j] = (ocorMap[j]||0)+1; });
  const ocorTop = Object.entries(ocorMap).sort((a,b)=>b[1]-a[1]).slice(0,5);
  // tipos de rota que atendem esse destino
  const tipoMap = {};
  fin.forEach(r => { const t = tipoRota(r.servico) || '—'; tipoMap[t] = (tipoMap[t]||0)+1; });
  const tipoTop = Object.entries(tipoMap).sort((a,b)=>b[1]-a[1]);
  const acls = pct>=90 ? 'dt-ok' : (pct>=80 ? 'dt-warn' : 'dt-crit');
  const op = opLabel();
  let html = `<div class="dt-action ${acls}"><span class="dt-action-ttl">Pontualidade no destino (${op})</span>${pct}% no prazo · ${n} viage${n!==1?'ns':'m'} no período</div>`;
  html += `<div class="dt-sec">Volume e prazo</div>`
    + dtField('Viagens finalizadas', n)
    + dtField('No prazo', noPrazo)
    + dtField('Atrasadas', at)
    + dtField('Pontualidade', pct+'%');
  html += `<div class="dt-sec">Pacotes</div>`
    + dtField('Total entregue', pac.toLocaleString('pt-BR'))
    + dtField('Média por viagem', mediaPac.toLocaleString('pt-BR'));
  if(canc.length) html += `<div class="dt-sec">Cancelamentos</div>`
    + dtField('Total cancelado', canc.length)
    + dtField('Infrutíferas', infrut);
  if(ocorTop.length) html += `<div class="dt-sec">Principais ocorrências (nos atrasos)</div>`
    + ocorTop.map(([k,v]) => dtField(k, v+'×')).join('');
  if(atrasadas.length){
    html += `<div class="dt-sec">Rotas atrasadas — identificação · trecho · ocorrência (${atrasadas.length})</div>`;
    html += atrasadas.map(relAtrasoItem).join('');
  }
  if(tipoTop.length) html += `<div class="dt-sec">Tipos de rota</div>`
    + tipoTop.map(([k,v]) => dtField(k, v+'×')).join('');
  $('#dt-title').textContent = `Destino · ${dest}`;
  $('#dt-body').innerHTML = html;
  const ov = $('#detail-overlay'); if(!ov) return;
  ov.style.display = 'flex'; document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => ov.classList.add('open'));
}
// Detalhe completo de uma viagem do histórico (clique numa linha dos Relatórios)
function openHistDetail(r){
  if(!r) return;
  const isRost = r.rostering_id && r.rostering_id !== '0';
  const id = isRost ? r.rostering_id : (r.route_id || '—');
  const tag = isRost ? 'Protocolo' : 'Travel ID';
  const canc = /cancel/i.test(r.estado||''), atr = /atrasad/i.test(r.resultado||'');
  const acls = canc ? 'dt-warn' : (atr ? 'dt-crit' : 'dt-ok');
  const sit = `${escapeHtml(r.estado||'')}${r.resultado?` · ${escapeHtml(r.resultado)}`:''}${canc && r.motivo_cancelamento?` · ${escapeHtml(r.motivo_cancelamento)}`:''}`;
  const just = relJustificativa(r);
  const dataFmt = r.data ? String(r.data).split('-').reverse().join('/') : '';
  let html = `<div class="dt-action ${acls}"><span class="dt-action-ttl">Situação</span>${sit}</div>`;
  html += `<div class="dt-sec">Identificação</div>`
    + `<div class="dt-row"><span class="dt-k">${tag}</span><span class="dt-v"><span class="mono">${escapeHtml(id)}</span> <span class="id-tag ${isRost?'id-proto':'id-travel'}">${tag}</span></span></div>`
    + dtField('Nomenclatura', r.servico) + dtField('Tipo da rota', tipoRota(r.servico)) + dtField('Trecho', r.trecho) + dtField('Data', dataFmt);
  html += `<div class="dt-sec">Rota</div>` + dtField('Origem', r.origem) + dtField('Destino', r.destino);
  html += `<div class="dt-sec">Tempos</div>`
    + dtField('Saída programada', r.saida_programada) + dtField('Saída real', r.saida_real) + dtField('Chegada', r.chegada);
  html += `<div class="dt-sec">Números</div>`
    + dtField('Resultado', r.resultado) + dtField('Pacotes', r.pacotes!=null ? (+r.pacotes).toLocaleString('pt-BR') : '');
  if(canc) html += `<div class="dt-sec">Cancelamento</div>` + dtField('Motivo', r.motivo_cancelamento);
  if(just || (r.causa_raiz||'').trim()) html += `<div class="dt-sec">Ocorrência</div>` + dtField('Ocorrência em sistema', just) + dtField('Causa raiz', r.causa_raiz);
  $('#dt-title').textContent = `Identificação · ${id}`;
  $('#dt-body').innerHTML = html + `<div id="dt-acoes"></div>`;
  renderAcoesInto(id, 'dt-acoes');
  const ov = $('#detail-overlay'); if(!ov) return;
  ov.style.display = 'flex'; document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => ov.classList.add('open'));
}
/* ---- Ações da equipe (marcar ciente / nota / atribuir) — grava no Supabase ---- */
function relUsuario(){
  let u = ''; try { u = localStorage.getItem('dhl_user') || ''; } catch(e){}
  if(!u){ u = (prompt('Seu nome (aparece nas ações da equipe):','') || '').trim(); if(u){ try { localStorage.setItem('dhl_user', u); } catch(e){} } }
  return u || 'Anônimo';
}
async function fetchAcoes(ref){
  if(!SUPABASE.url || !ref) return [];
  try {
    const r = await fetch(`${SUPABASE.url}/rest/v1/acoes?ref=eq.${encodeURIComponent(ref)}&order=criado_em.asc`, { headers:{ apikey:SUPABASE.anon, Authorization:'Bearer '+SUPABASE.anon }, cache:'no-store' });
    return r.ok ? await r.json() : [];
  } catch(e){ return []; }
}
async function postAcao(ref, tipo, texto){
  if(!SUPABASE.url || !ref) return false;
  try {
    const r = await fetch(`${SUPABASE.url}/rest/v1/acoes`, { method:'POST',
      headers:{ apikey:SUPABASE.anon, Authorization:'Bearer '+SUPABASE.anon, 'Content-Type':'application/json', Prefer:'return=minimal' },
      body: JSON.stringify([{ ref:String(ref), tipo, texto:texto||null, autor: relUsuario() }]) });
    return r.ok;
  } catch(e){ return false; }
}
function renderAcoesList(acoes){
  const l = $('#acoes-list'); if(!l) return;
  if(!acoes.length){ l.innerHTML = `<div class="ocor-empty" style="padding:6px 0">Nenhuma ação registrada ainda.</div>`; return; }
  l.innerHTML = acoes.map(a => {
    const icon = a.tipo==='ciente' ? '✓' : (a.tipo==='atribuido' ? '👤' : '📝');
    const label = a.tipo==='ciente' ? 'marcou ciente' : (a.tipo==='atribuido' ? `atribuiu a <b>${escapeHtml(a.texto||'—')}</b>` : `anotou: ${escapeHtml(a.texto||'')}`);
    const when = a.criado_em ? new Date(a.criado_em).toLocaleString('pt-BR') : '';
    return `<div class="acao-item"><span class="acao-ic">${icon}</span><div><b>${escapeHtml(a.autor||'—')}</b> ${label}<div class="acao-when">${when}</div></div></div>`;
  }).join('');
}
async function renderAcoesInto(ref, elId){
  const el = $('#'+elId); if(!el) return;
  el.innerHTML = `<div class="dt-sec">Ações da equipe</div>
    <div id="acoes-list" class="acoes-list">carregando…</div>
    <div class="acoes-form">
      <button class="acao-btn" data-acao="ciente">✓ Marcar ciente</button>
      <div class="acao-row"><input id="acao-nota" class="acao-inp" placeholder="Adicionar nota…"><button class="acao-btn" data-acao="nota">Nota</button></div>
      <div class="acao-row"><input id="acao-resp" class="acao-inp" placeholder="Atribuir a…"><button class="acao-btn" data-acao="atribuido">Atribuir</button></div>
    </div>`;
  renderAcoesList(await fetchAcoes(ref));
  el.querySelectorAll('.acao-btn').forEach(b => b.addEventListener('click', async () => {
    const tipo = b.dataset.acao;
    let texto = '';
    if(tipo==='nota') texto = ($('#acao-nota') ? $('#acao-nota').value : '').trim();
    if(tipo==='atribuido') texto = ($('#acao-resp') ? $('#acao-resp').value : '').trim();
    if((tipo==='nota' || tipo==='atribuido') && !texto) return;
    b.disabled = true;
    await postAcao(ref, tipo, texto);
    renderAcoesList(await fetchAcoes(ref));
    b.disabled = false;
    if($('#acao-nota')) $('#acao-nota').value = '';
    if($('#acao-resp')) $('#acao-resp').value = '';
  }));
}
function relFlash(sel){ const el = $(sel); if(!el) return; el.scrollIntoView({ behavior:'smooth', block:'start' }); el.classList.remove('rel-flash'); void el.offsetWidth; el.classList.add('rel-flash'); }
function relKpiAction(which){
  if(which==='atraso'){ _relAtrasoTipo=null; renderRelAtrasos(); relFlash('#rel-atr-panel'); }
  else if(which==='canc'){ _relCancMotivo=null; renderRelCancelamentos(); relFlash('#rel-canc-panel'); }
  else if(which==='infrut'){ _relCancMotivo='__infrut__'; renderRelCancelamentos(); relFlash('#rel-canc-panel'); }
  else if(which==='pont'){ relFlash('#rel-pont-panel'); }
}
function bindRelatorios(){
  $$('#rel-op-switch .rel-op-btn').forEach(b => b.addEventListener('click', () => {
    _relTipoOp = b.dataset.op;
    $$('#rel-op-switch .rel-op-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    _relCancMotivo = null; _relAtrasoTipo = null;
    renderRelatorios();
  }));
  $$('.rel-fase-btn').forEach(b => b.addEventListener('click', () => {
    _relFase = b.dataset.fase;
    $$('.rel-fase-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    _relCancMotivo = null; _relAtrasoTipo = null;
    renderRelatorios();
  }));
  $$('.rel-per-btn').forEach(b => b.addEventListener('click', () => {
    _relPeriodo = b.dataset.per;
    $$('.rel-per-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    const cw = $('#rel-custom'); if(cw) cw.style.display='none';
    renderRelatorios();
  }));
  const cb = $('#rel-custom-btn');
  if(cb) cb.addEventListener('click', () => { const cw=$('#rel-custom'); if(cw) cw.style.display = (cw.style.display==='none'||!cw.style.display)?'flex':'none'; });
  const ap = $('#rel-custom-aplicar');
  if(ap) ap.addEventListener('click', () => {
    const s=$('#rel-custom-ini'), e=$('#rel-custom-fim');
    if(s && e && s.value && e.value){ _relStart=s.value; _relEnd=e.value; _relPeriodo='custom'; $$('.rel-per-btn').forEach(x=>x.classList.remove('active')); renderRelatorios(); }
  });
  document.addEventListener('click', e => {
    const kpi = e.target.closest('#rel-kpis .kpi-card[data-relkpi]'); if(kpi){ relKpiAction(kpi.dataset.relkpi); return; }
    const mr = e.target.closest('.rel-motivo-row'); if(mr){ _relCancMotivo = mr.dataset.motivo; renderRelCancelamentos(); return; }
    if(e.target.closest('#rel-canc-back')){ _relCancMotivo = null; renderRelCancelamentos(); return; }
    const chip = e.target.closest('.rel-chip'); if(chip){ _relAtrasoTipo = chip.dataset.tipo || null; renderRelAtrasos(); return; }
    const dtr = e.target.closest('#rel-dest-tbody tr[data-dest]'); if(dtr){ openDestDetail(dtr.dataset.dest); return; }
    const rec = e.target.closest('.rec-row[data-dest]'); if(rec){ openDestDetail(rec.dataset.dest); return; }
    const cnav = e.target.closest('.cal-nav'); if(cnav){ calNav(cnav.dataset.cal); return; }
    const cday = e.target.closest('.cal-day[data-calday]'); if(cday){ openDayDetail(cday.dataset.calday); return; }
    const tr = e.target.closest('#view-relatorios tbody tr[data-rid]'); if(tr){ openHistDetail(_relRowMap[tr.dataset.rid]); return; }
    const rtr = e.target.closest('#view-alertas tbody tr[data-rrid]'); if(rtr){ openHistDetail(_riscoRowMap[rtr.dataset.rrid]); return; }
  });
}

/* ----------------------------------------------------------------------- */
/* Painel de detalhe da rota (clique numa linha)                            */
/* ----------------------------------------------------------------------- */
function dtField(label, value){
  if(value == null || value === '') return '';
  return `<div class="dt-row"><span class="dt-k">${label}</span><span class="dt-v">${escapeHtml(String(value))}</span></div>`;
}
// endereço vira link clicável quando for URL (ex.: link do Maps)
function addrLink(end){
  if(!end) return '';
  return /^https?:\/\//i.test(end)
    ? `<a href="${escapeHtml(end)}" target="_blank" rel="noopener" class="dt-link">Abrir no mapa ↗</a>`
    : escapeHtml(end);
}
// linha de service center: Nome (SIGLA) + endereço escrito + link "Abrir no mapa"
function scRow(label, nome, sigla, endereco, maps){
  if(!nome && !sigla && !endereco && !maps) return '';
  let v = `${escapeHtml(nome||'')}${sigla?` <span class="dt-sigla">${escapeHtml(sigla)}</span>`:''}`;
  if(endereco) v += `<div class="dt-addr">${escapeHtml(endereco)}</div>`;
  if(maps && /^https?:\/\//i.test(maps)) v += `<div>${addrLink(maps)}</div>`;
  return `<div class="dt-row"><span class="dt-k">${label}</span><span class="dt-v">${v}</span></div>`;
}
function openDetail(proto){
  const eta = (DASHBOARD_DATA.eta || []).find(d => String(d.protocolo).trim() === proto);
  const etd = (DASHBOARD_DATA.etd || []).find(d => String(d.protocolo).trim() === proto);
  const val = (DASHBOARD_DATA.validacao || []).find(d => String(d.protocolo).trim() === proto);
  const ocor = OCOR_INDEX[proto];

  let action = 'Sem ação pendente para este protocolo no momento.', acls = 'dt-ok';
  if(etd && etd.naoIniciada){
    action = `Rota ainda não iniciou (Estado na Base: ${etd.baseEstado||'Pendente'}). Não há atraso em trânsito — aguardando a saída da origem.`; acls = 'dt-ok';
  } else if(etd && etd.risco === 'vermelho'){
    action = `Verifique este possível atraso: o veículo precisa manter ${etd.kmMedio} km/h de média para chegar no prazo. Acione a torre e o motorista.`; acls = 'dt-crit';
  } else if(eta && eta.classificacao === 'vermelho'){
    action = `Chegada atrasada${eta.atrasoMin!=null?` em ${eta.atrasoMin} min`:''}. Confirme o motivo na origem.`; acls = 'dt-crit';
  } else if(etd && etd.parado){
    action = `Veículo parado (status SM: ${etd.statusSM||'—'}). Confirme o motivo e acione o condutor.`; acls = 'dt-warn';
  } else if(val && (val.divergencia||'').trim()){
    action = `Divergência no portal: ${val.divergencia}. Corrija o cadastro.`; acls = 'dt-warn';
  } else if(ocor){
    action = `Ocorrência registrada: ${ocor}. Avalie a necessidade de ação.`; acls = 'dt-warn';
  }

  const watched = isWatched(proto);
  let html = `<button id="dt-watch" class="dt-watch ${watched?'on':''}" data-proto="${escapeHtml(proto)}">${watched?'★ Em observação':'☆ Observar este protocolo'}</button>`
    + `<div class="dt-action ${acls}"><span class="dt-action-ttl">Ação recomendada</span>${escapeHtml(action)}</div>`;
  if(eta){
    html += `<div class="dt-sec">Chegada · ETA</div>`
      + dtField('Resultado', eta.classificacaoTexto) + dtField('Horário máximo', fmtDateTime(eta.horarioMax))
      + dtField('Chegada real', fmtDateTime(eta.horarioReal)) + dtField('Status da rota', eta.statusK)
      + dtField('Status SM', eta.statusL) + dtField('Status da viagem', eta.statusViagem)
      + dtField('Motorista', eta.motorista) + dtField('Placa', eta.placa);
  }
  if(etd){
    html += `<div class="dt-sec">Em viagem · ETD</div>`
      + dtField('Destino', etd.destino) + dtField('Nomenclatura', etd.rota) + dtField('Placa', etd.placa)
      + dtField('ETA destino', fmtDateTime(etd.etaDestino)) + dtField('Faixa', etd.riscoTexto)
      + dtField('Km/h médio necessário', etd.kmMedio!=null ? etd.kmMedio+' km/h' : '')
      + dtField('Km faltante', etd.kmFaltante!=null ? etd.kmFaltante+' km' : '')
      + dtField('Deslocamento na última hora', etd.deslocHora!=null ? etd.deslocHora+' km' : '')
      + dtField('Velocidade', etd.velocidadeAtual!=null ? etd.velocidadeAtual+' km/h' : '')
      + dtField('Status SM (GR)', etd.statusSM)
      + (etd.sm ? dtField('SM', etd.sm) : '')
      + (etd.paradaHora ? dtField('Parado desde', etd.paradaHora) : '')
      + dtField('Pacotes', etd.pacotes!=null ? etd.pacotes.toLocaleString('pt-BR') : '')
      + (etd.postoFiscal ? dtField('Posto fiscal', etd.postoSituacao + (etd.postoKm!=null?` · ${etd.postoKm} km`:'')) : '')
      + (etd.ocorrencia ? dtField('Ocorrência', etd.ocorrencia) : '');
    if(etd.baseEstado || etd.origemATD || etd.causaRaiz){
      html += `<div class="dt-sec">Base · fonte central</div>`
        + dtField('Estado', etd.baseEstado) + dtField('Substatus', etd.baseSub)
        + dtField('Saída real da origem', etd.origemATD) + dtField('Causa raiz do incidente', etd.causaRaiz)
        + dtField('Rostering ID', etd.protocolo) + dtField('Route ID', etd.routeId);
    }
    if(etd.odOrigemNome || etd.odDestinoNome || etd.origemEndereco || etd.destinoEndereco){
      html += `<div class="dt-sec">Origem / Destino · service center</div>`
        + scRow('Origem', etd.odOrigemNome, etd.odOrigemSigla, etd.origemEndereco, etd.origemMaps)
        + scRow('Destino', etd.odDestinoNome, etd.odDestinoSigla, etd.destinoEndereco, etd.destinoMaps);
    }
  }
  if(val){
    html += `<div class="dt-sec">Portal · auditoria</div>`
      + dtField('Status portal', val.statusPortal) + dtField('Divergência', val.divergencia) + dtField('Placas', val.placas);
  }
  const descs = (typeof buildDescarga==='function' ? buildDescarga() : []).filter(d => String(d.protocolo).trim() === proto);
  if(descs.length){
    html += `<div class="dt-sec">Descarga · destino</div>`;
    descs.forEach(d => {
      const tempoLbl = d.status==='Descarregado' ? 'Descarga vs prazo' : (d.status==='Descarregando' ? 'Aguardando descarga há' : 'Tempo');
      const tempoVal = d.status==='Descarregado' ? fmtDelta(d.deltaMin) : (d.status==='Descarregando' ? fmtDur(d.esperaMin) : '—');
      html += dtField('Destino', `${d.destino||'—'} · ${d.resultado||d.status}`)
        + dtField('Deveria chegar', fmtHora(d.etaDest))
        + dtField('Chegou', fmtHora(d.chegada))
        + dtField('Fim da descarga', fmtHora(d.fimDescarga))
        + dtField('Prazo de descarga', fmtHora(d.prazoDescarga))
        + dtField(tempoLbl, tempoVal)
        + (d.tempoMin != null ? dtField('Permanência no pátio', fmtDur(d.tempoMin)) : '');
    });
  }
  if(!eta && !etd && !val && !descs.length) html += `<div class="empty-state">Sem dados detalhados para este protocolo.</div>`;

  const _n = (etd && etd.rota) || (eta && eta.rota) || '';
  $('#dt-title').textContent = 'Identificação · ' + proto + (_n ? ' · ' + _n : '');
  $('#dt-body').innerHTML = html + `<div id="dt-acoes"></div>`;
  renderAcoesInto(proto, 'dt-acoes');
  const ov = $('#detail-overlay');
  ov.style.display = 'flex'; document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => ov.classList.add('open'));
}
function closeDetail(){
  const ov = $('#detail-overlay'); if(!ov) return;
  ov.classList.remove('open'); document.body.style.overflow = '';
  setTimeout(() => { ov.style.display = 'none'; }, 200);
}
function bindRowDetails(){
  document.addEventListener('click', (e) => {
    if(e.target.closest('#dt-close') || e.target.id === 'detail-overlay'){ closeDetail(); return; }
    const wb = e.target.closest('#dt-watch');
    if(wb){ toggleWatch(wb.dataset.proto); return; }
    const wi = e.target.closest('.watch-item');
    if(wi){ openDetail(wi.dataset.proto); return; }
    const ac = e.target.closest('.alert-card');
    if(ac){ openDetail(ac.dataset.proto); return; }
    const ocr = e.target.closest('#alertas-ocor-tbody tr[data-proto]');
    if(ocr){ openDetail(ocr.dataset.proto); return; }
    const gxr = e.target.closest('#view-gestao tbody tr[data-proto]');
    if(gxr){ openDetail(gxr.dataset.proto); return; }
    const oclr = e.target.closest('#ofen-clear');
    if(oclr){ gestaoDestSel = null; renderGestaoDest(); renderOfensores(); return; }
    const ofr = e.target.closest('.ofen-row');
    if(ofr){ openDetail(ofr.dataset.proto); return; }
    const gdr = e.target.closest('.gx-dest-row');
    if(gdr && gdr.dataset.dest){ gestaoDestSel = (gestaoDestSel===gdr.dataset.dest?null:gdr.dataset.dest); renderGestaoDest(); renderOfensores(); return; }
    const gj = e.target.closest('.gx-jump');
    if(gj){ gestaoJump(gj.dataset.jump); return; }
    const tr = e.target.closest('.table-wrap tbody tr');
    if(tr && OP_ATIVA !== 'meli') return;   // detalhe depende da Base/SM do MELI (v1)
    if(tr && !tr.querySelector('.empty-state')){
      const cell = tr.querySelector('.mono');
      const proto = cell ? cell.textContent.trim() : '';
      if(proto) openDetail(proto);
    }
  });
  document.addEventListener('keydown', (e) => { if(e.key === 'Escape') closeDetail(); });
}

/* ----------------------------------------------------------------------- */
/* Toast de novo crítico + Saúde dos dados                                  */
/* ----------------------------------------------------------------------- */
function showToast(msg, cls){
  const wrap = document.getElementById('toast-container');
  if(!wrap) return;
  const t = document.createElement('div');
  t.className = 'toast ' + (cls || '');
  t.innerHTML = msg;
  wrap.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 6500);
}
let _knownCrit = null;
function checkNewCriticals(){
  if(OP_ATIVA !== 'meli') return;   // alertas/toasts usam Base/SM do MELI
  const crit = buildAlerts().filter(a => a.cls === 'b-vermelho');
  const cur = new Set(crit.map(a => a.origem + ':' + a.protocolo));
  if(_knownCrit !== null){
    crit.forEach(a => {
      const k = a.origem + ':' + a.protocolo;
      if(!_knownCrit.has(k)) showToast(`<b>Novo alerta crítico</b><br>${escapeHtml(a.origem)} · ${escapeHtml(a.protocolo)} — ${escapeHtml(a.what)}`, 'toast-crit');
    });
  }
  _knownCrit = cur;
}
function fmtRelativo(ms){
  const min = Math.round((Date.now() - ms) / 60000);
  if(min < 1) return 'agora mesmo';
  if(min === 1) return 'há 1 min';
  if(min < 60) return `há ${min} min`;
  return `há ${Math.round(min/60)}h`;
}
function updateDataHealth(){
  const dot = document.querySelector('.live-dot'), pill = document.querySelector('.live-pill'), lbl = $('#lastUpdateLabel');
  if(!dot || !lbl) return;
  const errs = DASHBOARD_DATA._loadErrors || [];
  if(errs.length){
    dot.style.background = 'var(--red)';
    if(pill) pill.title = 'Falha ao carregar: ' + errs.join(' · ');
    lbl.textContent = `⚠ ${errs.length} aba(s) com erro`;
    return;
  }
  const ms = DASHBOARD_DATA._lastSyncMs;
  if(!ms){ lbl.textContent = 'Sincronizando…'; return; }
  const ageMin = (Date.now() - ms) / 60000;
  dot.style.background = ageMin > 12 ? 'var(--amber)' : 'var(--green)';
  if(pill) pill.title = ageMin > 12 ? 'Os dados podem estar desatualizados.' : 'Dados atualizados.';
  let txt = `Atualizado ${fmtRelativo(ms)}`;
  if(_nextSyncMs){
    const s = Math.max(0, Math.round((_nextSyncMs - Date.now()) / 1000));
    txt += ` · próx. ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
  }
  lbl.textContent = txt;
}
let _nextSyncMs = null;   // quando dispara a próxima atualização automática
function startHealthMonitor(){ setInterval(updateDataHealth, 1000); }   // 1s p/ a contagem regressiva

// atalhos de teclado: 1-6 trocam de aba, "/" foca a busca global, Esc fecha
function bindKeyboard(){
  document.addEventListener('keydown', (e) => {
    if(e.target.matches && e.target.matches('input, textarea')){
      if(e.key === 'Escape') e.target.blur();
      return;
    }
    if(e.key === '/'){ e.preventDefault(); const s = $('#global-search'); if(s) s.focus(); return; }
    if(/^[1-6]$/.test(e.key)){
      const t = ['alertas','eta','etd','xpt','validacao','mapa'][+e.key - 1];
      if(t) activateTab(t);
    }
  });
}

/* ----------------------------------------------------------------------- */
/* Busca global (protocolo / placa / destino em todas as abas)              */
/* ----------------------------------------------------------------------- */
function bindGlobalSearch(){
  const inp = $('#global-search'), box = $('#global-results');
  if(!inp || !box) return;
  const run = () => {
    const q = inp.value.trim().toLowerCase();
    if(q.length < 2){ box.classList.remove('open'); box.innerHTML = ''; return; }
    const seen = new Set(), hits = [];
    const scan = (arr, getWhere) => (arr || []).forEach(d => {
      const p = String(d.protocolo || '').trim();
      if(!p || seen.has(p)) return;
      const hay = `${p} ${d.placa||''} ${d.destino||''} ${d.origem||''} ${d.rota||''}`.toLowerCase();
      if(hay.includes(q)){ seen.add(p); hits.push({ p, n: d.rota||'', w: getWhere(d) }); }
    });
    scan(DASHBOARD_DATA.etd, d => d.destino || d.placa || '');
    scan(DASHBOARD_DATA.eta, d => `${d.origem||''} → ${d.destino||''}`);
    const top = hits.slice(0, 8);
    box.innerHTML = top.length
      ? top.map(h => `<div class="gs-item" data-proto="${escapeHtml(h.p)}"><span class="gs-p">${escapeHtml(h.p)}${h.n ? ` <span class="gs-n">${escapeHtml(h.n)}</span>` : ''}</span><span class="gs-w">${escapeHtml(h.w)}</span></div>`).join('')
      : `<div class="gs-empty">Nada encontrado para "${escapeHtml(q)}"</div>`;
    box.classList.add('open');
  };
  inp.addEventListener('input', run);
  inp.addEventListener('focus', run);
  box.addEventListener('click', e => {
    const it = e.target.closest('.gs-item'); if(!it) return;
    openDetail(it.dataset.proto); box.classList.remove('open'); inp.value = ''; inp.blur();
  });
  document.addEventListener('click', e => { if(!e.target.closest('.gsearch')) box.classList.remove('open'); });
}

/* ----------------------------------------------------------------------- */
/* Observar protocolo (watch list em localStorage)                          */
/* ----------------------------------------------------------------------- */
function getWatch(){ try { return JSON.parse(localStorage.getItem('dhl_watch') || '[]'); } catch(e){ return []; } }
function isWatched(p){ return getWatch().includes(p); }
function toggleWatch(p){
  let w = getWatch();
  w = w.includes(p) ? w.filter(x => x !== p) : w.concat(p);
  try { localStorage.setItem('dhl_watch', JSON.stringify(w)); } catch(e){}
  renderWatch();
  markWatched();
  const btn = $('#dt-watch');
  if(btn && btn.dataset.proto === p){
    const on = w.includes(p);
    btn.classList.toggle('on', on);
    btn.textContent = on ? '★ Em observação' : '☆ Observar este protocolo';
  }
}
function watchStatus(p){
  const etd = (DASHBOARD_DATA.etd || []).find(d => String(d.protocolo).trim() === p);
  const eta = (DASHBOARD_DATA.eta || []).find(d => String(d.protocolo).trim() === p);
  if(etd){
    if(etd.finalizada) return { txt:'Finalizado', cls:'b-cinza' };
    if(etd.parado) return { txt:'Parado', cls:'b-amarelo' };
    return { txt: etd.riscoTexto || 'Em viagem', cls: etd.risco==='vermelho'?'b-vermelho':(etd.risco==='amarelo'?'b-amarelo':'b-verde') };
  }
  if(eta) return { txt: eta.classificacaoTexto || 'ETA', cls: eta.classificacao==='vermelho'?'b-vermelho':(eta.classificacao==='cinza'?'b-cinza':'b-verde') };
  return { txt:'—', cls:'b-cinza' };
}
function renderWatch(){
  const el = $('#watch-list'); if(!el) return;
  const w = getWatch();
  const cnt = $('#watch-cnt'); if(cnt) cnt.textContent = w.length;
  if(!w.length){
    el.innerHTML = `<div class="empty-state" style="padding:16px 8px">Nenhum protocolo em observação. Abra um protocolo (clique numa linha) e toque em "Observar".</div>`;
    return;
  }
  el.innerHTML = w.map(p => {
    const s = watchStatus(p);
    const n = nomenFor(p);
    return `<div class="watch-item" data-proto="${escapeHtml(p)}"><span class="wi-id"><span class="mono">${escapeHtml(p)}</span>${n ? `<span class="wi-nomen">${escapeHtml(n)}</span>` : ''}</span><span class="badge ${s.cls}"><span class="badge-dot"></span>${escapeHtml(s.txt)}</span></div>`;
  }).join('');
}

// anima os números dos KPIs (count-up) na carga e a cada atualização
function animateNumbers(){
  if(typeof requestAnimationFrame === 'undefined') return;
  // aba em segundo plano: o rAF fica suspenso e o KPI travaria no 1º frame (0). Mantém o valor final.
  if(typeof document !== 'undefined' && document.hidden){
    $$('.kpi-value').forEach(el => { const n=el.textContent.trim().match(/[\d.]+/); el.dataset.prev = n ? String(parseInt(n[0].replace(/\./g,''),10)) : ''; });
    return;
  }
  $$('.kpi-value').forEach(el => {
    const txt = el.textContent.trim();
    const num = txt.match(/[\d.]+/);
    if(!num){ el.dataset.prev = ''; return; }
    const target = parseInt(num[0].replace(/\./g,''), 10);
    if(isNaN(target)) return;
    const prefix = txt.slice(0, num.index), suffix = txt.slice(num.index + num[0].length);
    const prev = (el.dataset.prev !== undefined && el.dataset.prev !== '') ? +el.dataset.prev : 0;
    el.dataset.prev = target;
    if(prev === target) return;
    const t0 = performance.now(), dur = 650;
    // rede de segurança: se o rAF for suspenso no meio (troca de aba), garante o valor final
    clearTimeout(el._animGuard);
    el._animGuard = setTimeout(() => { el.textContent = txt; }, dur + 260);
    (function frame(now){
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      const v = Math.round(prev + (target - prev) * e);
      el.textContent = prefix + v.toLocaleString('pt-BR') + suffix;
      if(t < 1) requestAnimationFrame(frame); else { clearTimeout(el._animGuard); el.textContent = txt; }
    })(t0);
  });
}

/* ======================================================================= */
/* DESCARGA — chegada e descarregamento no destino (Base: Y/Z/AA/AB)        */
/*  Y Destino ETA  = deveria chegar   · Z Destino ATA = chegou de verdade   */
/*  AA Destino ATD = fim da descarga  · AB Destino ETD = prazo p/ descarregar*/
/*  Cada trecho da Base é uma descarga (um destino). Reversa/XPT à parte.    */
/* ======================================================================= */
let _descTipoOp = 'linehaul';   // Line Haul (padrão) × XPT × Reversa
let _descSearch = '';
let _descFiltro = '';           // filtro de status via KPI: '' | acaminho | pendente | descarregado | fora
let _descPeriodo = 'tudo';      // hoje | 24h | 7d | tudo
function fmtDur(min){
  if(min == null || isNaN(min)) return '—';
  const m = Math.max(0, Math.round(min));
  if(m < 60) return m + 'min';
  const h = Math.floor(m/60), r = m % 60;
  return r ? `${h}h${String(r).padStart(2,'0')}` : `${h}h`;
}
// Tempo da descarga vs prazo (AB → AA): negativo = antecipada, positivo = atraso.
function fmtDelta(min){
  if(min == null || isNaN(min)) return '—';
  const m = Math.round(min);
  if(m === 0) return 'no horário';
  return (m < 0 ? '−' : '+') + fmtDur(Math.abs(m));
}
function descRef(d){ return parseDateBR(d.chegada) || parseDateBR(d.etaDest); }   // data p/ o período
function descNoPeriodo(d){
  if(_descPeriodo === 'tudo') return true;
  const ref = descRef(d); if(!ref) return false;
  const t = new Date(ref).getTime(), now = Date.now();
  if(_descPeriodo === 'hoje') return new Date(ref).toDateString() === new Date().toDateString();
  if(_descPeriodo === '24h')  return t >= now - 24*3600e3;
  if(_descPeriodo === '7d')   return t >= now - 7*24*3600e3;
  return true;
}
function buildDescarga(){
  const base = DASHBOARD_DATA.base || [];
  const now = Date.now();
  // Multi-trecho: a descarga vale no DESTINO FINAL. Pontos intermediários (destino de um trecho
  // que é origem de outro trecho da mesma rota) são transbordo, não a entrega — ficam de fora.
  const origensPorProto = {};
  base.forEach(b => {
    const p = String(b.protocolo || '').trim(); if(!p) return;
    (origensPorProto[p] = origensPorProto[p] || new Set()).add(String(b.origem || '').trim());
  });
  const out = [];
  base.forEach(b => {
    const estado = String(b.estado || '').trim();
    if(/cancel/i.test(estado)) return;              // cancelada não descarrega
    if(/pendente/i.test(estado)) return;            // rota nem iniciou → fora do escopo
    const p = String(b.protocolo || '').trim();
    const destino = String(b.destino || '').trim();
    if(destino && origensPorProto[p] && origensPorProto[p].has(destino)) return;   // é transbordo (origem de outro trecho) → não é o destino final
    const etaDest = parseDateBR(b.destinoETA);
    if(!etaDest) return;                            // sem destino programado → fora do escopo
    const chegada = parseDateBR(b.destinoATA);
    const saiu    = parseDateBR(b.origemATD);
    if(!saiu && !chegada) return;                   // nem saiu da origem nem chegou → não está em deslocamento
    const fim     = parseDateBR(b.fimDescarga);
    const prazo   = parseDateBR(b.prazoDescarga);
    // Atraso da descarga = horário que deveria descarregar (AB) × horário que descarregou (AA/fim). Prazo absoluto da planilha.
    const deadline = prazo;
    // Regra: chegou (Z) e ainda sem bipagem de descarga (AA vazio) = AGUARDANDO DESCARGA — mesmo que a Base já tenha finalizado a viagem.
    let status, classe, resultado = '';
    if(!chegada){ status = 'A caminho'; classe = 'cinza'; }
    else if(!fim){
      status = 'Descarregando'; classe = 'amarelo';   // aguardando descarga (chegou, sem bipagem de fim)
      if(deadline && now > new Date(deadline).getTime()){ classe = 'vermelho'; resultado = 'Prazo estourado'; }
    } else {
      status = 'Descarregado';
      if(deadline && new Date(fim).getTime() > new Date(deadline).getTime()){ classe = 'vermelho'; resultado = 'Atrasado'; }
      else if(deadline && chegada && etaDest && new Date(chegada).getTime() < new Date(etaDest).getTime()){ classe = 'verde'; resultado = 'No prazo · Descarga antecipada'; }
      else { classe = 'verde'; resultado = 'No prazo'; }
    }
    // Tempo da descarga = prazo que deveria descarregar (AB) → horário que descarregou (AA).
    // Negativo = descarregou antes do prazo (antecipada); positivo = atraso.
    const deltaMin  = (fim && deadline) ? (new Date(fim) - new Date(deadline)) / 60000 : null;
    const tempoMin  = (chegada && fim) ? (new Date(fim) - new Date(chegada)) / 60000 : null;         // permanência no pátio (referência)
    const esperaMin = (status === 'Descarregando') ? (now - new Date(chegada).getTime()) / 60000 : null;  // só p/ quem está de fato descarregando
    out.push({
      protocolo: b.protocolo, servico: b.servico, origem: b.origem, destino: b.destino,
      etaDest: b.destinoETA, chegada: b.destinoATA, fimDescarga: b.fimDescarga, prazoDescarga: b.prazoDescarga,
      deadline, saidaOrigem: b.origemATD, pacotes: b.pacotes, estado, status, classe, resultado, deltaMin, tempoMin, esperaMin
    });
  });
  return out;
}
function descByOpPeriodo(){   // universo dos KPIs: operação + período (antes do status/busca)
  return buildDescarga().filter(d => opDe(d) === _descTipoOp && descNoPeriodo(d));
}
function descStatusMatch(d){
  if(!_descFiltro) return true;
  if(_descFiltro === 'acaminho')     return d.status === 'A caminho';
  if(_descFiltro === 'pendente')     return d.status === 'Descarregando';
  if(_descFiltro === 'descarregado') return d.status === 'Descarregado';
  if(_descFiltro === 'fora')         return d.classe === 'vermelho';
  return true;
}
function getDescargaFiltered(){
  const q = _descSearch.trim().toLowerCase();
  return descByOpPeriodo().filter(d => {
    if(!descStatusMatch(d)) return false;
    if(!q) return true;
    return [d.protocolo, d.servico, d.destino, d.origem].some(v => String(v||'').toLowerCase().includes(q));
  });
}
function descTempoCell(d){
  if(d.status === 'Descarregado')  return fmtDur(d.tempoMin);
  if(d.status === 'Descarregando') return `${fmtDur(d.esperaMin)} <span class="hint">aguardando</span>`;
  return '—';
}
function renderDescarga(){
  const universo = descByOpPeriodo();
  const aCaminho = universo.filter(d => d.status === 'A caminho').length;
  const pend     = universo.filter(d => d.status === 'Descarregando').length;
  const desc     = universo.filter(d => d.status === 'Descarregado');
  const noPrazo  = desc.filter(d => d.classe === 'verde').length;           // no prazo + antecipada (visual)
  const foraPrazo = universo.filter(d => d.classe === 'vermelho').length;   // descarregado atrasado + prazo estourado
  const tempos   = desc.map(d => d.deltaMin).filter(v => v != null).sort((a,b) => a - b);
  const tMed     = tempos.length ? tempos[Math.floor(tempos.length/2)] : null;      // mediana do desvio vs prazo
  const medidos  = desc.filter(d => d.deltaMin != null).length;             // descargas mensuráveis (com fim e prazo)
  const noPrazoMed = desc.filter(d => d.deltaMin != null && d.deltaMin <= 0).length; // fim ≤ prazo (inclui antecipada)
  const taxa     = medidos ? Math.round(noPrazoMed / medidos * 100) : null;
  const set = (id,v) => { const el = $('#'+id); if(el) el.textContent = v; };
  set('desc-kpi-total', universo.length);
  set('desc-kpi-caminho', aCaminho);
  set('desc-kpi-pend', pend);
  set('desc-kpi-desc', desc.length);
  set('desc-kpi-atraso', foraPrazo);
  const pacAtraso = universo.filter(d => d.classe === 'vermelho').reduce((s,d) => s + (Number(d.pacotes)||0), 0);
  set('desc-kpi-atraso-sub', pacAtraso ? pacAtraso.toLocaleString('pt-BR') + ' pacotes impactados' : 'Descarga após o prazo AB');
  set('desc-kpi-taxa', taxa == null ? '—' : taxa + '%');
  set('desc-kpi-tempo', fmtDelta(tMed));
  const badge = $('#badgeDescarga'); if(badge) badge.textContent = pend + aCaminho;
  $$('#view-descarga .kpi-card[data-desc-filtro]').forEach(c => c.classList.toggle('active', !!_descFiltro && c.dataset.descFiltro === _descFiltro));
  // ribbon (mesmo padrão das outras abas)
  const state = foraPrazo > 0 ? 'vermelho' : (pend > 0 ? 'amarelo' : 'verde');
  let hl;
  if(foraPrazo > 0)      hl = `<span class="hl-strong">${foraPrazo}</span> descarga${foraPrazo>1?'s':''} fora do prazo`;
  else if(pend > 0)      hl = `<span class="hl-strong">${pend}</span> em descarregamento`;
  else                   hl = universo.length ? 'Descargas em dia' : 'Sem descargas no período';
  setRibbon('descarga', state, hl,
    segBar([{n:noPrazo,color:'var(--green)'},{n:foraPrazo,color:'var(--red)'},{n:pend,color:'var(--amber)'},{n:aCaminho,color:'var(--grey)'}]),
    statItem('var(--green)','No prazo',noPrazo)+statItem('var(--red)','Fora do prazo',foraPrazo)+statItem('var(--amber)','Descarregando',pend)+statItem('var(--grey)','A caminho',aCaminho));
  // donut
  if(typeof Chart !== 'undefined' && $('#chartDescStatus')){
    destroyChart('descStatus');
    charts.descStatus = new Chart($('#chartDescStatus'), {
      type:'doughnut',
      data:{ labels:['No prazo','Fora do prazo','Descarregando','A caminho'],
        datasets:[{ data:[noPrazo,foraPrazo,pend,aCaminho],
          backgroundColor:[PALETTE.green, PALETTE.red, PALETTE.amber, PALETTE.grey], borderWidth:0 }] },
      options:{ responsive:true, maintainAspectRatio:false, cutout:'60%',
        plugins:{legend:{position:'bottom', labels:{padding:10, usePointStyle:true, pointStyle:'circle', font:{size:10}}}} }
    });
  }
  // busca aplicada ao universo (op + período já aplicados); depois separa em 3 tabelas
  const q = _descSearch.trim().toLowerCase();
  const vis = universo.filter(d => !q || [d.protocolo,d.servico,d.destino,d.origem].some(v => String(v||'').toLowerCase().includes(q)));
  const caminhoRows = vis.filter(d => d.status === 'A caminho').sort((a,b)=>(parseDateBR(a.etaDest)||'').localeCompare(parseDateBR(b.etaDest)||''));
  const pendRows    = vis.filter(d => d.status === 'Descarregando').sort((a,b)=>(b.esperaMin||0)-(a.esperaMin||0));
  const ordD = { vermelho:0, cinza:1, verde:2 };
  const descRows    = vis.filter(d => d.status === 'Descarregado').sort((a,b)=>(ordD[a.classe]-ordD[b.classe]) || ((parseDateBR(b.chegada)||'').localeCompare(parseDateBR(a.chegada)||'')));
  const fill = (id, rws, fn, cols, msg) => { const tb=$('#'+id); if(tb) tb.innerHTML = rws.length ? rws.map(fn).join('') : `<tr><td colspan="${cols}"><div class="empty-state">${msg}</div></td></tr>`; };
  const cnt = (id,n) => { const e=$('#'+id); if(e) e.textContent = n; };
  const pk = d => d.pacotes != null ? Number(d.pacotes).toLocaleString('pt-BR') : '—';
  fill('desc-caminho-tbody', caminhoRows, d => `
    <tr data-proto="${escapeHtml(String(d.protocolo||''))}" style="cursor:pointer">
      <td>${escapeHtml(String(d.protocolo||''))}</td><td>${escapeHtml(String(d.servico||''))}</td><td>${escapeHtml(String(d.destino||'—'))}</td>
      <td>${fmtHora(d.etaDest)}</td><td>${fmtHora(d.saidaOrigem)}</td><td class="num">${pk(d)}</td><td>${classeBadge(d.classe,'A caminho')}</td>
    </tr>`, 7, 'Nenhum veículo a caminho do destino.');
  cnt('desc-caminho-cnt', caminhoRows.length);
  fill('desc-pend-tbody', pendRows, d => `
    <tr data-proto="${escapeHtml(String(d.protocolo||''))}" style="cursor:pointer">
      <td>${escapeHtml(String(d.protocolo||''))}</td><td>${escapeHtml(String(d.servico||''))}</td><td>${escapeHtml(String(d.destino||'—'))}</td>
      <td>${fmtHora(d.chegada)}</td><td class="num">${fmtDur(d.esperaMin)}</td><td>${fmtDateTime(d.deadline)||'—'}</td><td class="num">${pk(d)}</td><td>${classeBadge(d.classe, d.resultado||'Descarregando')}</td>
    </tr>`, 8, 'Nenhuma descarga em andamento agora.');
  cnt('desc-pend-cnt', pendRows.length);
  fill('desc-desc-tbody', descRows, d => `
    <tr data-proto="${escapeHtml(String(d.protocolo||''))}" style="cursor:pointer">
      <td>${escapeHtml(String(d.protocolo||''))}</td><td>${escapeHtml(String(d.servico||''))}</td><td>${escapeHtml(String(d.destino||'—'))}</td>
      <td>${fmtHora(d.chegada)}</td><td>${fmtHora(d.fimDescarga)}</td><td>${fmtDateTime(d.deadline)||'—'}</td><td class="num">${fmtDelta(d.deltaMin)}</td><td class="num">${pk(d)}</td><td>${classeBadge(d.classe, d.resultado||d.status)}</td>
    </tr>`, 9, 'Nenhuma descarga concluída no período.');
  cnt('desc-desc-cnt', descRows.length);
  const total=$('#desc-count'); if(total) total.textContent = vis.length;
}
function bindDescarga(){
  $$('#desc-op-switch .rel-op-btn').forEach(b => b.addEventListener('click', () => {
    _descTipoOp = b.dataset.op;
    $$('#desc-op-switch .rel-op-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    renderDescarga();
  }));
  $$('#desc-per-switch .rel-op-btn').forEach(b => b.addEventListener('click', () => {
    _descPeriodo = b.dataset.per;
    $$('#desc-per-switch .rel-op-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    renderDescarga();
  }));
  $$('#view-descarga .kpi-card[data-desc-goto]').forEach(c => c.addEventListener('click', () => {
    const sec = document.getElementById(c.dataset.descGoto);
    if(sec) sec.scrollIntoView({ behavior:'smooth', block:'start' });
  }));
  const s = $('#f-desc-search');
  if(s) s.addEventListener('input', () => { _descSearch = s.value; renderDescarga(); });
  const ex = $('#desc-export');
  if(ex) ex.addEventListener('click', () => {
    const q = _descSearch.trim().toLowerCase();
    const rows = descByOpPeriodo().filter(d => !q || [d.protocolo,d.servico,d.destino,d.origem].some(v => String(v||'').toLowerCase().includes(q)));
    const fd = x => { const iso = parseDateBR(x); return iso ? fmtDateTime(iso) : (x || ''); };
    const cols = [
      {label:'Protocolo', get:d=>d.protocolo}, {label:'Rota', get:d=>d.servico}, {label:'Destino', get:d=>d.destino},
      {label:'Situação', get:d=>d.resultado||d.status},
      {label:'Deveria chegar', get:d=>fd(d.etaDest)}, {label:'Chegou', get:d=>fd(d.chegada)},
      {label:'Fim da descarga', get:d=>fd(d.fimDescarga)}, {label:'Prazo descarga (AB)', get:d=>fd(d.prazoDescarga)},
      {label:'Descarga vs prazo (min)', get:d=>d.deltaMin!=null?Math.round(d.deltaMin):''},
      {label:'Aguardando (min)', get:d=>d.esperaMin!=null?Math.round(d.esperaMin):''},
      {label:'Pacotes', get:d=>d.pacotes!=null?d.pacotes:''}
    ];
    downloadCsv(`descarga_${_descTipoOp}_${_descPeriodo}.csv`, toCsv(cols, rows));
  });
  const view = $('#view-descarga');
  if(view) view.addEventListener('click', e => {
    const tr = e.target.closest('#view-descarga tbody tr[data-proto]');
    if(tr && tr.dataset.proto) openDetail(tr.dataset.proto);
  });
}

/* ---- Operação ativa (MELI / Shopee / Amazon) ------------------------------
   OPERACOES vem de ops/operacoes.js. MELI usa DASHBOARD_DATA; as outras guardam
   as linhas já traduzidas pelo adaptador em OPS_DATA. */
let OP_ATIVA = 'meli';
const OPS_DATA = { shopee:{ eta:[], etd:[] }, amazon:{ eta:[], etd:[] } };
function opRows(tab){
  if(OP_ATIVA === 'meli' || !OPS_DATA[OP_ATIVA]) return DASHBOARD_DATA[tab] || [];
  return OPS_DATA[OP_ATIVA][tab] || [];
}
function opTemAba(op, tab){
  const a = OPERACOES[op] && OPERACOES[op].abas;
  return a === 'todas' || (Array.isArray(a) && a.includes(tab));
}
function setOperacao(op, opts = {}){
  if(!operacaoDisponivel(op)) op = 'meli';
  const mudou = op !== OP_ATIVA;
  OP_ATIVA = op;
  try { localStorage.setItem('dhl_op', op); } catch(e){}
  $$('.op-btn').forEach(b => { b.classList.toggle('on', b.dataset.op === op); b.hidden = !operacaoDisponivel(b.dataset.op); });
  $$('.tab-btn').forEach(b => { b.hidden = !opTemAba(op, b.dataset.tab); });
  const gs = $('.gsearch'); if(gs) gs.style.display = (op === 'meli') ? '' : 'none';
  if(mudou){   // filtros da operação anterior não valem pra nova
    Object.keys(filters.eta).forEach(k => { filters.eta[k] = Array.isArray(filters.eta[k]) ? [] : ''; });
    Object.keys(filters.etd).forEach(k => { filters.etd[k] = Array.isArray(filters.etd[k]) ? [] : ''; });
    ['#f-eta-search','#f-etd-search'].forEach(id => { const i = $(id); if(i) i.value = ''; });
  }
  const ativa = document.querySelector('.tab-btn.active');
  if(!ativa || ativa.hidden) activateTab('eta');
  if(opts.render === false) return;
  initEtaFilters(); initEtdFilters();
  renderAll();
  syncFilterUI('eta'); syncFilterUI('etd');
}
// ponto vermelho no botão da operação que tem crítico
function atualizarPontosOp(){
  const crit = (eta, etd) => eta.some(d => d.classificacao === 'vermelho' && !d.ehXpt)
                          || etd.some(d => d.risco === 'vermelho' && !d.finalizada && !d.ehXpt && !d.naoPrioritaria && !d.naoIniciada);
  $$('.op-btn').forEach(b => {
    const op = b.dataset.op;
    b.hidden = !operacaoDisponivel(op);
    const eta = op === 'meli' ? (DASHBOARD_DATA.eta || []) : (OPS_DATA[op] ? OPS_DATA[op].eta : []);
    const etd = op === 'meli' ? (DASHBOARD_DATA.etd || []) : (OPS_DATA[op] ? OPS_DATA[op].etd : []);
    b.classList.toggle('crit', crit(eta, etd));
  });
}
function bindOperacoes(){
  $$('.op-btn').forEach(b => b.addEventListener('click', () => { if(b.dataset.op !== OP_ATIVA) setOperacao(b.dataset.op); }));
}
function operacaoSalva(){
  let op = 'meli';
  try { op = localStorage.getItem('dhl_op') || 'meli'; } catch(e){}
  return operacaoDisponivel(op) ? op : 'meli';
}

function renderAll(){
  enrichData();
  // Line Haul (XPT é operação à parte, contada só na aba XPT)
  const etdAtivos = (DASHBOARD_DATA.etd || []).filter(d => !d.finalizada && !d.ehXpt);
  $('#badgeEta').textContent = (DASHBOARD_DATA.eta || []).filter(d => !d.ehXpt).length;
  $('#badgeEtd').textContent = etdAtivos.length;
  $('#badgeXpt').textContent = DASHBOARD_DATA.xpt.length;
  $('#badgeVal').textContent = DASHBOARD_DATA.validacao.length;
  if(OP_ATIVA !== 'meli'){
    $('#badgeEta').textContent = opRows('eta').length;
    $('#badgeEtd').textContent = opRows('etd').filter(d => !d.finalizada).length;
  }
  atualizarPontosOp();
  refreshEta();
  refreshEtd();
  renderXptTable();
  renderValTable();
  renderDocs();
  $('#badgeMapa').textContent = etdAtivos.filter(d => !d.naoPrioritaria && !d.naoIniciada && !d.divergenciaSM).length;
  // resumo útil no masthead (substitui o subtítulo decorativo)
  const etaAtras = DASHBOARD_DATA.eta.filter(d => d.classificacao === 'vermelho').length;
  const etdCrit  = etdAtivos.filter(d => !d.naoPrioritaria && (d.risco === 'vermelho' || d.parado)).length;
  const emViagem = etdAtivos.filter(d => !d.naoIniciada).length;
  const aguard   = etdAtivos.filter(d => d.naoIniciada).length;
  const mm = $('#masthead-meta');
  if(mm) mm.textContent = `${emViagem} em viagem${aguard?` · ${aguard} aguardando início`:''} · ${etaAtras + etdCrit} exigindo atenção`;
  if(mm && OP_ATIVA !== 'meli'){
    const oe = opRows('eta'), od = opRows('etd').filter(d => !d.finalizada);
    const att = oe.filter(d => d.classificacao === 'vermelho').length + od.filter(d => d.risco === 'vermelho').length;
    mm.textContent = `${OPERACOES[OP_ATIVA].rotulo} · ${od.length} em viagem · ${att} exigindo atenção`;
  }
  renderFleetMap();
  updateNavHealth();
  recordSnapshot();
  renderAlertas();
  renderGestao();
  renderDescarga();
  renderWatch();
  checkNewCriticals();
  renderTrend();
  reapplySorts();
  markWatched();
  animateNumbers();
  updateDataHealth();
}

/* ----------------------------------------------------------------------- */
/* Eventos                                                                  */
/* ----------------------------------------------------------------------- */
// KPIs clicáveis: clicar num card aplica/limpa o filtro correspondente
function bindKpiCards(){
  $$('.kpi-card.clickable').forEach(card => {
    card.addEventListener('click', () => {
      const tab = card.dataset.kpiTab, key = card.dataset.kpiKey, val = card.dataset.kpiVal;
      const f = filters[tab];
      if(key === 'parados' || key === 'posto'){
        f[key] = f[key].length ? [] : ['1'];
      } else if(val === ''){
        f[key] = [];                                   // card "Total" → limpa esse filtro
      } else {
        f[key] = (f[key].length === 1 && f[key][0] === val) ? [] : [val]; // alterna
      }
      if(tab === 'eta') refreshEta(); else refreshEtd();
      syncFilterUI(tab);
    });
  });
}

function anyFilterActive(tab){
  const f = filters[tab];
  return Object.keys(f).some(k => Array.isArray(f[k]) ? f[k].length > 0 : !!f[k]);
}
function syncKpiActive(tab){
  $$(`.kpi-card.clickable[data-kpi-tab="${tab}"]`).forEach(card => {
    const key = card.dataset.kpiKey, val = card.dataset.kpiVal;
    const f = filters[tab];
    let active;
    if(key === 'parados' || key === 'posto') active = f[key].length > 0;
    else if(val === '')   active = !anyFilterActive(tab);
    else                  active = f[key].includes(val);
    card.classList.toggle('active', active);
  });
}

function bindTabs(){
  $$('.tab-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      $$('.tab-btn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      ['eta','etd','descarga','xpt','validacao','docs','mapa','alertas','gestao','relatorios'].forEach(t=>{
        const v = $('#view-'+t); if(v) v.style.display = (t===tab)?'block':'none';
      });
      // entrada suave da aba ativa (re-dispara a animação)
      const av = $('#view-'+tab);
      if(av){ av.classList.remove('view-anim'); void av.offsetWidth; av.classList.add('view-anim'); }
      // recalcula tamanho dos gráficos da aba aberta
      Object.values(charts).forEach(c=>c.resize());
      // o mapa precisa recalcular tamanho quando a aba fica visível
      if(tab==='mapa') renderFleetMap();
      if(tab==='alertas'){ renderAlertas(); renderTrend(); fetchAtrasosSemOcorrencia(); }
      if(tab==='gestao'){ renderGestao(); }
      if(tab==='descarga'){ renderDescarga(); }
      if(tab==='relatorios'){ renderRelatorios(); }
      if(tab==='validacao') renderValTable();
      if(tab==='docs') renderDocs();
      if(tab==='xpt') renderXptTable();
      saveView();
    });
  });
}

/* ---- Lembrar a visão: aba ativa + filtros (localStorage) ----------------- */
function saveView(){
  try {
    const btn = document.querySelector('.tab-btn.active');
    // filtros salvos são só do MELI: em Shopee/Amazon mantém os que já estavam guardados
    const prev = JSON.parse(localStorage.getItem('dhl_view') || '{}');
    const meli = OP_ATIVA === 'meli';
    localStorage.setItem('dhl_view', JSON.stringify({
      tab: btn ? btn.dataset.tab : 'eta',
      eta: meli ? filters.eta : prev.eta, etd: meli ? filters.etd : prev.etd
    }));
  } catch(e){}
}
function restoreView(){
  try {
    const v = JSON.parse(localStorage.getItem('dhl_view') || '{}');
    if(OP_ATIVA !== 'meli') return v.tab || 'eta';   // filtros salvos são do MELI
    if(v.eta) Object.keys(filters.eta).forEach(k => { if(v.eta[k] !== undefined) filters.eta[k] = v.eta[k]; });
    if(v.etd) Object.keys(filters.etd).forEach(k => { if(v.etd[k] !== undefined) filters.etd[k] = v.etd[k]; });
    return v.tab || 'eta';
  } catch(e){ return 'eta'; }
}
function activateTab(tab){
  if(typeof OP_ATIVA !== 'undefined' && !opTemAba(OP_ATIVA, tab)) tab = 'eta';   // aba que a operação não tem
  const btn = document.querySelector(`.tab-btn[data-tab="${tab}"]`);
  if(btn) btn.click();
}

/* ---- Exportar visão filtrada para CSV (separador ; + BOM p/ Excel BR) ---- */
function toCsv(cols, rows){
  const esc = v => { v = (v==null?'':String(v)); return /[";\n]/.test(v) ? '"'+v.replace(/"/g,'""')+'"' : v; };
  return [cols.map(c=>c.label).join(';'), ...rows.map(r => cols.map(c=>esc(c.get(r))).join(';'))].join('\r\n');
}
function downloadCsv(name, text){
  const blob = new Blob(['﻿'+text], { type:'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 1500);
}
function csvStamp(){
  const d = new Date(), p = n => String(n).padStart(2,'0');
  return `${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
}
function exportEtaCsv(){
  const cols = [
    {label:'Protocolo', get:d=>d.protocolo}, {label:'Rota', get:d=>d.rota}, {label:'Motorista', get:d=>d.motorista},
    {label:'Placa', get:d=>d.placa}, {label:'Horario maximo', get:d=>fmtDateTime(d.horarioMax)}, {label:'Chegada real', get:d=>fmtDateTime(d.horarioReal)},
    {label:'Resultado', get:d=>d.classificacaoTexto}, {label:'Status K', get:d=>d.statusK}, {label:'Status L', get:d=>d.statusL},
    {label:'Status viagem', get:d=>d.statusViagem}
  ];
  downloadCsv(`eta_${csvStamp()}.csv`, toCsv(cols, getEtaFiltered()));
}
function exportEtdCsv(){
  const cols = [
    {label:'Protocolo', get:d=>d.protocolo}, {label:'Nomenclatura', get:d=>d.rota}, {label:'Placa', get:d=>d.placa},
    {label:'Destino', get:d=>d.destino}, {label:'ETA destino', get:d=>fmtDateTime(d.etaDestino)}, {label:'Km faltante', get:d=>d.kmFaltante},
    {label:'Km/h medio', get:d=>d.kmMedio}, {label:'Faixa', get:d=>d.riscoTexto}, {label:'Desloc 1h', get:d=>d.deslocHora},
    {label:'Velocidade', get:d=>d.velocidadeAtual}, {label:'Status SM (GR)', get:d=>d.statusSM}, {label:'SM', get:d=>d.sm}, {label:'Parado desde', get:d=>d.paradaHora}, {label:'Posto fiscal', get:d=>d.postoSituacao},
    {label:'Ocorrencia', get:d=>d.ocorrencia}
  ];
  downloadCsv(`etd_${csvStamp()}.csv`, toCsv(cols, getEtdFiltered()));
}

/* ---- Ordenação por clique no cabeçalho da tabela (A→Z / Z→A) ------------- */
// Chave cronológica pra células de data "DD/MM HH:MM" (ou com ano). Sem isso o sort
// comparava texto e ordenava por DIA do mês (31/07 vinha depois de 01/08). null = não é data.
function _cellDateKey(s){
  const m = String(s).trim().match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?:[ T](\d{1,2}):(\d{2}))?$/);
  if(!m) return null;
  const dd=+m[1], mm=+m[2], yy=m[3], hh=+(m[4]||0), mi=+(m[5]||0);
  const y = yy ? (+yy < 100 ? 2000 + +yy : +yy) : new Date().getFullYear();
  return ((y*12 + (mm-1))*31 + dd)*1440 + hh*60 + mi;
}
function cmpCell(a, b){
  const ta = (a && a.textContent || '').trim(), tb = (b && b.textContent || '').trim();
  const ka = _cellDateKey(ta), kb = _cellDateKey(tb);
  if(ka != null && kb != null) return ka - kb;           // datas: cronológico
  return ta.localeCompare(tb, 'pt-BR', { numeric:true, sensitivity:'base' });  // resto: texto/número
}
let _sortState = {};   // tbodyId -> {idx, dir}, p/ manter ordenação após re-render
function sortTableByHeader(th){
  const table = th.closest('table'), tbody = table && table.querySelector('tbody');
  if(!tbody) return;
  const idx = Array.prototype.indexOf.call(th.parentNode.children, th);
  const dir = th.getAttribute('data-sort') === 'asc' ? -1 : 1;
  th.parentNode.querySelectorAll('th').forEach(h => h.removeAttribute('data-sort'));
  th.setAttribute('data-sort', dir === 1 ? 'asc' : 'desc');
  if(tbody.id) _sortState[tbody.id] = { idx, dir };
  applySortTo(tbody, idx, dir);
}
function applySortTo(tbody, idx, dir){
  const rows = Array.prototype.filter.call(tbody.querySelectorAll('tr'), r => !r.querySelector('.empty-state'));
  if(rows.length < 2) return;
  rows.sort((a, b) => cmpCell(a.children[idx], b.children[idx]) * dir);
  rows.forEach(r => tbody.appendChild(r));
}
// re-aplica a ordenação ativa de cada tabela depois que ela é redesenhada
function reapplySorts(){
  Object.keys(_sortState).forEach(id => {
    const tbody = document.getElementById(id);
    if(tbody) applySortTo(tbody, _sortState[id].idx, _sortState[id].dir);
  });
}
// marca com ★ os protocolos em observação em qualquer tabela
function markWatched(){
  const w = new Set(getWatch());
  document.querySelectorAll('.table-wrap tbody tr').forEach(tr => {
    const cell = tr.querySelector('.mono');
    const p = cell ? cell.textContent.trim() : '';
    tr.classList.toggle('watched', !!(p && w.has(p)));
  });
}
function makeTablesSortable(){
  // todas as tabelas (as em .table-wrap e as novas em .table-scroll dentro de painéis)
  document.querySelectorAll('.table-scroll thead th').forEach(th => {
    if(th.classList.contains('sortable')) return;
    th.classList.add('sortable');
    th.addEventListener('click', () => sortTableByHeader(th));
  });
}

function bindFilters(){
  $('#f-eta-search').addEventListener('input',  e=>{ filters.eta.search=e.target.value; refreshEta(); saveView(); });
  $('#clearEtaFilters').addEventListener('click', ()=>{
    filters.eta = { classe:[], status:[], tipo:[], resp:[], search:'' };
    $('#f-eta-search').value=''; refreshEta(); syncFilterUI('eta');
  });

  $('#f-etd-search').addEventListener('input',   e=>{ filters.etd.search=e.target.value; refreshEtd(); saveView(); });
  $('#clearEtdFilters').addEventListener('click', ()=>{
    filters.etd = { banda:[], status:[], tipo:[], destino:[], parados:[], posto:[], search:'' };
    $('#f-etd-search').value=''; refreshEtd(); syncFilterUI('etd');
  });
  const eb = $('#exportEta'); if(eb) eb.addEventListener('click', exportEtaCsv);
  const xb = $('#exportEtd'); if(xb) xb.addEventListener('click', exportEtdCsv);

  bindKpiCards();

  $('#refreshBtn').addEventListener('click', ()=>{
    const btn = $('#refreshBtn');
    if(DATA_SOURCE === 'sheets' && hasSheetUrls()){
      btn.textContent = '⏳ Atualizando…';
      loadFromSheets()
        .then(()=>{ initEtaFilters(); initEtdFilters(); renderAll(); btn.textContent = '✓ Atualizado'; })
        .catch(e=>{ setStatus('⚠ ' + e.message); btn.textContent = '⚠ Erro'; })
        .finally(()=> setTimeout(()=>{ btn.textContent = '↻ Atualizar'; }, 1800));
    } else {
      renderAll();
      btn.textContent = '✓ Atualizado';
      setTimeout(()=>{ btn.textContent = '↻ Atualizar'; }, 1500);
    }
  });
}

/* ----------------------------------------------------------------------- */
/* Boot                                                                     */
/* ----------------------------------------------------------------------- */
let autoRefreshTimer = null;

function setStatus(msg){
  if(msg) $('#lastUpdateLabel').textContent = msg;
}

function startAutoRefresh(){
  if(autoRefreshTimer) clearInterval(autoRefreshTimer);
  if(DATA_SOURCE !== 'sheets' || !hasSheetUrls()) return;
  _nextSyncMs = Date.now() + AUTO_REFRESH_MIN * 60 * 1000;
  autoRefreshTimer = setInterval(()=>{
    loadFromSheets()
      .then(()=>{ initEtaFilters(); initEtdFilters(); renderAll(); })
      .catch(e => setStatus('⚠ ' + e.message))
      .finally(()=>{ _nextSyncMs = Date.now() + AUTO_REFRESH_MIN * 60 * 1000; });
  }, AUTO_REFRESH_MIN * 60 * 1000);
}

// logos oficiais: tenta .svg, depois .png, e por fim cai no desenho (fallback)
function brandImgRetry(el, alt){
  if(el.dataset.tried){ const b = el.closest('.lk-brand'); if(b) b.classList.add('fail'); }
  else { el.dataset.tried = '1'; el.src = alt; }
}
function sideLogoFail(el){
  if(el.dataset.tried){ el.style.display = 'none'; const c = el.parentElement.querySelector('.dhl-chip'); if(c) c.style.display = ''; }
  else { el.dataset.tried = '1'; el.src = 'dhl.png'; }
}

/* ---- Modo telão (TV), impressão/PDF e modo compacto --------------------- */
let _tvTimer = null, _tvIdx = 0;
const TV_TABS = ['alertas','gestao','mapa','etd'];
function startTv(){
  document.body.classList.add('tv');
  const el = document.documentElement;
  if(el.requestFullscreen) el.requestFullscreen().catch(()=>{});
  const tvTabs = () => { const t = TV_TABS.filter(x => opTemAba(OP_ATIVA, x)); return t.length > 1 ? t : ['eta','etd']; };
  _tvIdx = 0; activateTab(tvTabs()[0]);
  _tvTimer = setInterval(() => { const t = tvTabs(); _tvIdx = (_tvIdx + 1) % t.length; activateTab(t[_tvIdx]); }, 12000);
}
function stopTv(){
  document.body.classList.remove('tv');
  if(_tvTimer){ clearInterval(_tvTimer); _tvTimer = null; }
  if(document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(()=>{});
}
function applyCompact(on){
  document.body.classList.toggle('compact', !!on);
  const b = $('#compactBtn'); if(b) b.classList.toggle('on', !!on);
  try { localStorage.setItem('dhl_compact', on ? '1' : '0'); } catch(e){}
}
function bindViewTools(){
  const tv = $('#tvBtn'); if(tv) tv.addEventListener('click', () => { _tvTimer ? stopTv() : startTv(); });
  const pr = $('#printBtn'); if(pr) pr.addEventListener('click', () => window.print());
  const cp = $('#compactBtn'); if(cp) cp.addEventListener('click', () => applyCompact(!document.body.classList.contains('compact')));
  document.addEventListener('fullscreenchange', () => { if(!document.fullscreenElement && _tvTimer) stopTv(); });
  let saved = '0'; try { saved = localStorage.getItem('dhl_compact') || '0'; } catch(e){}
  applyCompact(saved === '1');
}

function startClock(){
  const el = $('#side-clock');
  if(!el) return;
  const tick = () => {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2,'0'), mi = String(d.getMinutes()).padStart(2,'0'), ss = String(d.getSeconds()).padStart(2,'0');
    const dia = d.toLocaleDateString('pt-BR', { weekday:'short', day:'2-digit', month:'2-digit' });
    el.innerHTML = `<span class="clk-time">${hh}:${mi}<span class="clk-sec">${ss}</span></span><span class="clk-date">${dia}</span>`;
  };
  tick(); setInterval(tick, 1000);
}

async function boot(){
  DIST.load();
  bindTheme();
  bindTabs();
  bindFilters();
  bindMapControls();
  startClock();
  makeTablesSortable();
  bindRowDetails();
  bindGlobalSearch();
  bindKeyboard();
  bindViewTools();
  bindRelatorios();
  bindDescarga();
  bindValidacao();
  bindDocs();
  bindOperacoes();
  setOperacao(operacaoSalva(), { render:false });
  { const xs = $('#f-xpt-search'); if(xs) xs.addEventListener('input', () => { _xptSearch = xs.value; renderXptTable(); }); }
  { const xst = $('#xpt-status'); if(xst) xst.addEventListener('change', () => { _xptStatus = xst.value; renderXptTable(); }); }
  { const xe = $('#xpt-export'); if(xe) xe.addEventListener('click', () => {
      const cols = [{label:'Protocolo',get:d=>d.protocolo},{label:'Nomenclatura',get:d=>d.rota},{label:'Motorista',get:d=>d.motorista},{label:'Placa',get:d=>d.placa},{label:'CPT previsto',get:d=>fmtDateTime(d.etaOrigem)},{label:'Bipagem CPT',get:d=>fmtDateTime(d.bipagemCPT)},{label:'Status',get:d=>d.status},{label:'Pacotes',get:d=>d.pacotes},{label:'DOC',get:d=>d.doc}];
      downloadCsv('xpt.csv', toCsv(cols, _xptLast)); }); }
  { const vs = $('#f-val-search'); if(vs) vs.addEventListener('input', () => { _valSearch = vs.value; renderValTable(); }); }
  { const ve = $('#val-export'); if(ve) ve.addEventListener('click', () => {
      const cols = [{label:'Protocolo',get:d=>d.protocolo},{label:'Serviço',get:d=>d.servico},{label:'Placas',get:d=>d.placas},{label:'Status portal',get:d=>d.statusPortal},{label:'Divergência',get:d=>d.divergencia}];
      downloadCsv('portal.csv', toCsv(cols, _valLast)); }); }
  document.querySelectorAll('.gx-export').forEach(btn => btn.addEventListener('click', () => {
    const key = btn.dataset.gx, rows = _gxLast[key] || [];
    const cols = [{label:'Protocolo',get:d=>d.protocolo},{label:'Nomenclatura',get:d=>d.rota},{label:'Placa',get:d=>d.placa},{label:'Origem',get:d=>d.origem},{label:'Destino',get:d=>d.destino},{label:'ETA destino',get:d=>fmtDateTime(d.etaDestino)},{label:'Horário máximo',get:d=>fmtDateTime(d.horarioMax)},{label:'Km faltante',get:d=>d.kmFaltante},{label:'Km/h médio',get:d=>d.kmMedio},{label:'Status SM',get:d=>d.statusSM},{label:'Situação',get:d=>d.riscoTexto||d.classificacaoTexto},{label:'Ocorrência',get:d=>d.ocorrencia||d.causaRaiz}];
    downloadCsv(key+'.csv', toCsv(cols, rows)); }));
  startHealthMonitor();
  document.querySelectorAll('.gx-search').forEach(inp => inp.addEventListener('input', () => { _gxSearch[inp.dataset.gx] = inp.value; renderGestao(); }));
  document.querySelectorAll('.gx-dest').forEach(sel => sel.addEventListener('change', () => { _gxDest[sel.dataset.gx] = sel.value; renderGestao(); }));
  const savedTab = restoreView();   // recupera filtros + aba ativa salvos

  // Aviso: aberto como arquivo (file://) bloqueia o fetch dos CSVs do Google
  const abertoComoArquivo = (location.protocol === 'file:');

  let loadErr = null;
  if(DATA_SOURCE === 'sheets' && hasSheetUrls()){
    if(abertoComoArquivo){
      // não adianta tentar buscar via file:// — mostra dados de exemplo + instrução
      setStatus('⚠ Abra pelo abrir-painel.bat (não por duplo clique)');
    } else {
      setStatus('Carregando dados do Sheets…');
      try { await loadFromSheets(); }
      catch(e){ loadErr = e; }   // erro parcial: segue com o que carregou
      startAutoRefresh();
    }
  }

  initEtaFilters();
  initEtdFilters();
  renderAll();
  fetchAtrasosSemOcorrencia();   // risco: atrasos finalizados sem ocorrência (ALERTAS)

  // aplica a visão salva (valores de busca, contadores de filtro, aba ativa)
  if($('#f-eta-search')) $('#f-eta-search').value = filters.eta.search || '';
  if($('#f-etd-search')) $('#f-etd-search').value = filters.etd.search || '';
  syncFilterUI('eta'); syncFilterUI('etd');
  if(savedTab && savedTab !== 'eta') activateTab(savedTab);

  if(abertoComoArquivo && DATA_SOURCE === 'sheets'){
    setStatus('⚠ Aberto como arquivo — rode o abrir-painel.bat p/ dados reais');
  } else if(loadErr){
    setStatus('⚠ Erro ao buscar: ' + loadErr.message);
  }
}

document.addEventListener('DOMContentLoaded', boot);

/* ----------------------------------------------------------------------- */
/* MAPA da frota (Leaflet + OpenStreetMap)                                  */
/* ----------------------------------------------------------------------- */
let _map = null, _fleetLayer = null, _mapFitted = false;
const RISK_COLOR = { verde:'#16a34a', amarelo:'#e08a00', vermelho:'#D40511', cinza:'#9aa0aa' };
let mapBands = { verde:true, amarelo:true, vermelho:true };   // filtro por faixa no mapa
let mapFocus = null;                                          // protocolo isolado

// isolar um veículo no mapa (chamado pelo link do popup)
window.mapIsolate = function(proto){ mapFocus = proto; const r = $('#map-reset'); if(r) r.style.display='inline-flex'; renderFleetMap(); };

function bindMapControls(){
  $$('.mlf[data-band]').forEach(b => b.addEventListener('click', () => {
    const band = b.dataset.band;
    mapBands[band] = !mapBands[band];
    b.classList.toggle('off', !mapBands[band]);
    renderFleetMap();
  }));
  const reset = $('#map-reset');
  if(reset) reset.addEventListener('click', () => { mapFocus = null; _mapFitted = false; reset.style.display='none'; renderFleetMap(); });
}

function initFleetMap(){
  if(_map || typeof L === 'undefined') return;
  const el = document.getElementById('fleetMap');
  if(!el) return;
  _map = L.map('fleetMap').setView([-15.0, -52.0], 4);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(_map);
  _fleetLayer = L.layerGroup().addTo(_map);
}

function renderFleetMap(){
  if(typeof L === 'undefined') return;       // Leaflet ainda não carregou
  initFleetMap();
  if(!_map || !_fleetLayer) return;
  _map.invalidateSize();
  _fleetLayer.clearLayers();
  const rows = (DASHBOARD_DATA.etd || []).filter(d =>
    !d.naoPrioritaria && !d.finalizada && !d.naoIniciada && !d.divergenciaSM &&
    mapBands[d.risco] !== false &&
    (!mapFocus || d.protocolo === mapFocus));
  let plotted = 0, np = 0, ri = 0, at = 0, semLoc = 0;
  rows.forEach(d => {
    const o = DIST.geo[normKey(d.origemGeo)], dst = DIST.geo[normKey(d.destinoGeo)];
    if(o === 'FAIL' || dst === 'FAIL'){ semLoc++; return; }            // sem coordenada (não geocodificou)
    if(!o || !dst){ DIST.enqueue(d.origemGeo, d.destinoGeo); return; }  // ainda resolvendo
    const total = DIST.get(d.origemGeo, d.destinoGeo);
    let frac = 0.5;
    if(total && total > 0 && d.kmFaltante != null) frac = Math.max(0, Math.min(1, (total - d.kmFaltante) / total));
    const color = RISK_COLOR[d.risco] || RISK_COLOR.cinza;
    const geom = DIST.geomOf(d.origemGeo, d.destinoGeo);
    let pos;
    if(geom){
      // rota real: linha pela estrada e veículo SOBRE a estrada
      L.polyline(geom, { color, weight:2, opacity:.45 }).addTo(_fleetLayer);
      pos = pointAlong(geom, frac);
    } else {
      // ainda sem geometria: linha reta provisória (busca enfileirada)
      DIST.enqueue(d.origemGeo, d.destinoGeo);
      L.polyline([[o.lat,o.lon],[dst.lat,dst.lon]], { color, weight:1, opacity:.18, dashArray:'4 5' }).addTo(_fleetLayer);
      pos = [ o.lat + frac*(dst.lat-o.lat), o.lon + frac*(dst.lon-o.lon) ];
    }
    const pct = Math.round(frac * 100);
    L.circleMarker(pos, { radius: mapFocus===d.protocolo?9:7, color:'#fff', weight:1.5, fillColor:color, fillOpacity:.95 })
      .bindPopup(`<b>${escapeHtml(d.protocolo)}</b> <span style="font-size:9px;font-weight:700;color:#6c707a;text-transform:uppercase">Protocolo</span><br>${escapeHtml(d.origemDisplay||d.origemGeo||'?')} → ${escapeHtml(d.destinoDisplay||d.destinoGeo||'?')}<br><div class="bar-mini bm-pop"><div class="bm-track"><div class="bm-fill ${FILL[d.risco]||'f-cinza'}" style="width:${pct}%"></div></div><span class="bm-pct">${pct}%</span></div>${d.kmFaltante!=null?d.kmFaltante+' km restantes':''}<br>${escapeHtml(d.riscoTexto||'')}${d.ocorrencia?'<br>⚠ '+escapeHtml(d.ocorrencia):''}${d.causaRaiz?'<br>Causa: '+escapeHtml(d.causaRaiz):''}<br><a href="#" onclick="mapIsolate('${escapeHtml(d.protocolo)}');return false;" style="color:#b8860b;font-weight:600">🔍 isolar no mapa</a>`)
      .addTo(_fleetLayer);
    plotted++;
    if(d.risco==='verde') np++; else if(d.risco==='amarelo') ri++; else if(d.risco==='vermelho') at++;
  });
  if(mapFocus && plotted > 0){
    try { _map.fitBounds(_fleetLayer.getBounds(), { maxZoom:9, padding:[40,40] }); } catch(e){}
  } else if(!_mapFitted && plotted > 0){
    // primeira carga: enquadra a frota no Brasil (depois respeita o zoom do usuário)
    try { _map.fitBounds(_fleetLayer.getBounds(), { maxZoom:6, padding:[30,30] }); _mapFitted = true; } catch(e){}
  }
  const hl = $('#mapa-ops-headline');
  if(hl){
    const resolvendo = rows.length - plotted - semLoc;
    const extra = [resolvendo>0?`${resolvendo} resolvendo`:'', semLoc>0?`${semLoc} sem localização`:''].filter(Boolean).join(' · ');
    hl.textContent = `${plotted} no mapa${extra?` · ${extra}`:''}`;
  }
  const st = $('#mapa-ops-stats');
  if(st){
    st.innerHTML = statItem('var(--green)','No prazo',np) + statItem('var(--amber)','Risco',ri) + statItem('var(--red)','Possível atraso',at);
  }
}

/* ----------------------------------------------------------------------- */
/* Tema NOC (claro ⇄ escuro)                                                */
/* ----------------------------------------------------------------------- */
function applyTheme(noc){
  document.body.classList.toggle('noc', !!noc);
  const b = $('#themeBtn'); if(b) b.textContent = noc ? '☀️' : '🌙';
  if(typeof Chart !== 'undefined') Chart.defaults.color = noc ? '#8b92a3' : PALETTE.dim;
  try { localStorage.setItem('dhl_theme', noc ? 'noc' : 'light'); } catch(e){}
}
function bindTheme(){
  let saved = 'light';
  try { saved = localStorage.getItem('dhl_theme') || 'light'; } catch(e){}
  applyTheme(saved === 'noc');
  const b = $('#themeBtn');
  if(b) b.addEventListener('click', () => {
    applyTheme(!document.body.classList.contains('noc'));
    if(typeof renderAll === 'function') renderAll();   // re-renderiza gráficos com a cor nova
  });
}

/* =========================================================================
   PRODUÇÃO — consumo do Google Sheets publicado (CSV)
   -------------------------------------------------------------------------
   Tudo abaixo já está funcional. Para ativar:
     - preencha SHEET_CSV (lá no topo do arquivo) e troque DATA_SOURCE='sheets'
   O parser lida com aspas/vírgulas/quebras de linha dentro de células.
   ========================================================================= */

/* ---- Parser CSV robusto (RFC 4180: aspas, vírgulas e \n dentro de campo) -- */
function parseCsv(text){
  if(!text) return [];
  // remove BOM
  text = text.replace(/^﻿/, '');
  const rows = [];
  let row = [], field = '', i = 0, inQuotes = false;
  while(i < text.length){
    const c = text[i];
    if(inQuotes){
      if(c === '"'){
        if(text[i+1] === '"'){ field += '"'; i += 2; continue; } // aspas escapadas ""
        inQuotes = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if(c === '"'){ inQuotes = true; i++; continue; }
    if(c === ','){ row.push(field); field=''; i++; continue; }
    if(c === '\r'){ i++; continue; }
    if(c === '\n'){ row.push(field); rows.push(row); row=[]; field=''; i++; continue; }
    field += c; i++;
  }
  // último campo/linha
  if(field.length || row.length){ row.push(field); rows.push(row); }
  if(!rows.length) return [];
  const headers = rows[0].map(h => h.trim());
  return rows.slice(1)
    .filter(r => r.some(v => (v||'').trim() !== ''))   // ignora linhas totalmente vazias
    .map(r => {
      const o = {};
      headers.forEach((h, idx) => { o[h] = (r[idx] !== undefined ? r[idx].trim() : ''); });
      // guarda as células na ordem para acesso por LETRA de coluna (A, B, C...)
      Object.defineProperty(o, '__cells', {
        value: r.map(v => (v !== undefined ? String(v).trim() : '')),
        enumerable: false
      });
      return o;
    });
}

/* ---- Acesso por letra de coluna (A=0, B=1, ... Z, AA, AB...) ------------- */
function colLetterToIndex(letter){
  let n = 0;
  const s = String(letter).toUpperCase();
  for(let i=0;i<s.length;i++){ n = n*26 + (s.charCodeAt(i)-64); }
  return n - 1;
}
// cell(row, 'F') → valor da coluna F daquela linha do CSV ('' se não existir)
function cell(row, letter){
  const cells = row && row.__cells;
  if(!cells) return '';
  const i = colLetterToIndex(letter);
  return (i >= 0 && cells[i] !== undefined) ? cells[i] : '';
}

/* normKey, indexRow, pick, parseDateBR, parseNum, isNA → ops/util.js */

// Deriva a cor do semáforo (verde/amarelo/vermelho/cinza) a partir do texto
function deriveClasse(texto){
  const t = normKey(texto);
  if(!t) return 'cinza';
  if(/nao chegara|atrasad|fora do prazo|estourou/.test(t)) return 'vermelho';
  if(/validar sm|falta|sem dado|sem posicao|conferir/.test(t)) return 'cinza';
  if(/risco|atencao|alerta/.test(t)) return 'amarelo';
  if(/no prazo|chegou|dentro do prazo|chegara dentro/.test(t)) return 'verde';
  return 'cinza';
}

/* ---- Mapeadores: linha do CSV -> objeto que o painel consome -------------
   Cada pick() lista aliases possíveis de cabeçalho. Se sua planilha usar um
   nome diferente, é só ADICIONAR o nome na lista (não precisa remover os outros).
   -------------------------------------------------------------------------- */
function mapEtaRow(row){
  const x = indexRow(row);
  const classeTexto = pick(x, ['classificacao texto','classificacao','status ots classificacao','semaforo','farol','classe']);
  return {
    protocolo:  cell(row,'A') || pick(x, ['protocolo','protocolo meli','id','tracking id']),   // A = Protocolo (posição)
    // B = nomenclatura. A aba passou a ter DUAS colunas "ROTA" (B = nomenclatura, M = tipo),
    // e a leitura por nome ficava com a última (o tipo) — por isso é lida por posição.
    rota:       cell(row,'B') || pick(x, ['rota','rota meli','servico','service']),
    motorista:  pick(x, ['motorista','condutor','driver']),
    placa:      pick(x, ['placa','placa cavalo','placa trator','plate']),
    etaOrigem:  parseDateBR(cell(row,'F')) || parseDateBR(pick(x, ['eta origem','eta na origem','eta','previsao chegada origem','horario eta'])),
    etaBipagem: parseDateBR(cell(row,'G')) || parseDateBR(pick(x, ['eta bipagem','bipagem','horario bipagem','data bipagem'])),
    status:     pick(x, ['status','status viagem','situacao']),
    statusOTS:  pick(x, ['status ots','ots','status no prazo']),
    tipoRota:   pick(x, ['tipo rota','tipo','modal','tipo de rota']),
    // N/O = origem e destino por NOME. Também há V/Y com as siglas e o mesmo cabeçalho,
    // o que fazia a leitura por nome trazer a sigla no lugar do nome.
    origem:     cell(row,'N') || pick(x, ['origem','local origem','base origem','from']),
    destino:    cell(row,'O') || pick(x, ['destino','local destino','base destino','to']),
    sinal:      pick(x, ['sinal','status sinal','posicao','rastreamento']),
    classificacaoTexto: classeTexto,
    classificacao:      deriveClasse(classeTexto),
    responsavel: pick(x, ['responsavel','analista','operador','owner']),
    preventivo:  pick(x, ['preventivo','contato preventivo']),
    checklist:   cell(row,'AF') || pick(x, ['checklist valido','checklist','check list']),   // AF = Checklist Valido
    velocidade:  parseNum(pick(x, ['velocidade','velocidade atual','km h','velocidade km h'])),
    // --- por POSIÇÃO de coluna (definido pelo Caio) ---
    horarioMax:  parseDateBR(cell(row,'F')),  // F = horário máximo de chegada
    horarioReal: parseDateBR(cell(row,'G')),  // G = horário real da chegada
    segundaBipagem: cell(row,'H'),            // H = ETA 2ª perna (prazo da 2ª coleta; "NÃO" = rota de 1 coleta só)
    segundaBipagemReal: cell(row,'I'),        // I = Bipagem ETA 2ª perna (bipagem REAL da 2ª coleta; vazio/"NÃO" = ainda não bipou)
    // M = TIPO DA ROTA (EXPRESSO, REV EXP, URBANO...). Lido por POSIÇÃO: a aba tem DUAS colunas
    // chamadas "TIPO" (M = tipo da rota, AA = rastreamento) e o índice por nome pegava a errada.
    tipoRota:    cell(row,'M') || pick(x, ['tipo rota','tipo de rota','tipo','modal']),
    statusK:     cell(row,'K'),               // K = status da rota
    statusL:     cell(row,'L'),               // L = status da rota
    statusViagem: cell(row,'U')               // U = status da viagem
  };
}

function mapEtdRow(row){
  const x = indexRow(row);
  const etaDestino = parseDateBR(pick(x, ['eta destino','eta no destino','eta','previsao chegada destino']));
  let substatus = pick(x, ['substatus','sub status','status prazo','prazo']);
  const status = pick(x, ['status','status viagem','situacao']);
  if(!substatus){ // deriva se a planilha não trouxer
    if(etaDestino && new Date(etaDestino) < new Date() && !/finaliz/i.test(status)) substatus = 'Atrasado';
    else substatus = 'No prazo';
  }
  return {
    protocolo:  pick(x, ['protocolo','protocolo meli','id']),
    rota:       pick(x, ['rota','servico','service']),
    placa:      pick(x, ['placa','placa cavalo','placa trator']),
    cpt:        parseDateBR(pick(x, ['cpt','cpt previsto','data cpt','horario cpt'])),
    etaDestino: etaDestino,
    status:     status,
    substatus:  substatus,
    destino:    pick(x, ['destino','cidade destino','base destino']),
    tipoRota:   pick(x, ['tipo rota','tipo','modal']),
    sm:         pick(x, ['sm','numero sm','sm brk','id sm']),
    statusSM:   pick(x, ['status sm','situacao sm','status viagem sm']),
    posicaoAtual: pick(x, ['posicao atual','posicao','localizacao','ultima posicao']),
    kmFaltante: parseNum(pick(x, ['km faltante','km restante','distancia restante','km para destino'])),
    kmh:        parseNum(pick(x, ['kmh','km h medio','media km h'])),
    velocidadeAtual: parseNum(pick(x, ['velocidade atual','velocidade','vel atual'])),
    pacotes:    parseNum(pick(x, ['pacotes','qtd pacotes','volumes','hus'])),
    situacaoFiscal: pick(x, ['situacao fiscal','fiscal','status fiscal']),
    origem:     pick(x, ['origem','base origem']),
    carregamento: pick(x, ['carregamento','tipo carregamento','saida']),
    statusBRK:  pick(x, ['status brk','brk','status sm brk']),
    tecnologia: pick(x, ['tecnologia','rastreador','tracker']),
    parada:     pick(x, ['parada','motivo parada']),
    obs:        pick(x, ['obs','observacao','observacoes']),
    // --- por POSIÇÃO de coluna (definido pelo Caio); fallback p/ cabeçalho/sample ---
    protocolo:  cell(row,'A') || pick(x, ['protocolo','protocolo meli','id']),               // A = protocolo
    rota:       cell(row,'B') || pick(x, ['rota','servico','service']),                       // B = nomenclatura
    placa:      cell(row,'C') || pick(x, ['placa','placa cavalo','placa trator']),            // C = placa
    etaDestino: parseDateBR(cell(row,'F')) || etaDestino,                                     // F = horário de destino
    statusSM:   cell(row,'L') || pick(x, ['status sm','situacao sm','status viagem sm']),     // L = status da SM
    kmMedio:    parseNum(cell(row,'Q')),                                                      // Q = km/h médio necessário
    deslocHora: parseNum(cell(row,'R')),                                                      // R = km percorridos na última hora
    velocidadeAtual: (cell(row,'S') !== '' ? parseNum(cell(row,'S'))                          // S = velocidade atual
                                           : parseNum(pick(x, ['velocidade atual','velocidade','vel atual']))),
    tipoRota:   cell(row,'J') || pick(x, ['tipo de rota','tipo rota','tipo','modal']),   // J = TIPO DE ROTA (cabeçalho mudou de "Tipo" p/ "TIPO DE ROTA")
    sm:         cell(row,'K') || pick(x, ['sm','numero sm','id sm']),   // K = número da SM
    paradaHora: cell(row,'X'),   // X = horário do parado (auto-preenche)
    postoU:     cell(row,'U'),   // U = posto fiscal (acompanhamento)
    postoV:     cell(row,'V'),   // V = posto fiscal (acompanhamento)
    docs:       cell(row,'W'),   // W = DOCS (documentos)
    bipagemCPT: parseDateBR(cell(row,'E')),   // E = Bipagem CPT (saída real) — base do prazo dos docs
    substatusH: cell(row,'H'),                // H = Substatus (NO PRAZO/ATRASADO = saída já bipada)
    pacotesT:   parseNum(cell(row,'T')),      // T = Pacotes (SUMIF da Base AK)
    // Travel ID pelo NOME do cabeçalho (a letra já mudou: AC → AD em 11/2026); AD de reserva
    travelId:   pick(x, ['travel id','travelid','route id']) || cell(row,'AD'),
    cpt:        parseDateBR(cell(row,'D')) || parseDateBR(pick(x, ['cpt','cpt previsto','data cpt','horario cpt']))  // D = CPT (checkpoint/saída)
    // origem/destino reais vêm da aba SM (cidade+UF) no enrichData — a coluna O do ETD é o sinal de GPS, não o destino
  };
}

// Aba XPT (acompanhamento de bipagem CPT). Colunas por POSIÇÃO:
// A protocolo · B rota · C motorista · D placa · E veículo · F ETA Origem (CPT previsto) ·
// G Bipagem CPT (real) · H status · J HUs · K Pcts · N DOC · O Performance · T Pontuação · U Obs
function mapXptRow(row){
  return {
    protocolo:  cell(row,'A'),
    rota:       cell(row,'B'),
    motorista:  cell(row,'C'),
    placa:      cell(row,'D'),
    veiculo:    cell(row,'E'),
    // A aba ganhou uma coluna: antes F=CPT previsto e G=bipagem real.
    // Hoje: F=ETA Origem · G=CPT (previsto) · I=Bipagem CPT (real).
    etaOrigem:  parseDateBR(cell(row,'G')),   // G = CPT previsto
    bipagemCPT: parseDateBR(cell(row,'I')),   // I = bipagem real do CPT
    status:     cell(row,'H'),
    hus:        parseNum(cell(row,'J')),
    pacotes:    parseNum(cell(row,'K')),
    doc:        cell(row,'N'),
    obs:        cell(row,'U')
  };
}

function mapValRow(row){
  const x = indexRow(row);
  return {
    protocolo:   pick(x, ['protocolo','protocolo meli','id']),
    placas:      pick(x, ['placas','placa','placas cavalo carreta']),
    servico:     pick(x, ['servico','rota','service']),
    statusPortal: cell(row,'H') || pick(x, ['status portal','validacao portal','portal','validacao']),  // H = status portal
    // pelo NOME do cabeçalho: a letra mudou com colunas inseridas (O → P → Q em 18/10/2026)
    divergencia:  pick(x, ['validacao dados incorretos','divergencia','divergencias','diferenca'])
  };
}

function mapAcompRow(row){
  const x = indexRow(row);
  return {
    protocolo:  pick(x, ['protocolo','protocolo meli','id']),
    rota:       pick(x, ['rota','servico']),
    cptPrevisto: parseDateBR(pick(x, ['cpt previsto','cpt programado','cpt'])),
    cptReal:     parseDateBR(pick(x, ['cpt real','cpt realizado','bipagem cpt'])),
    status:     pick(x, ['status','situacao']),
    desvio:     parseNum(pick(x, ['desvio','desvio min','desvio minutos']))
  };
}

// Aba SM: liga origem/destino (cidade + UF) ao protocolo. Colunas por POSIÇÃO:
// F = protocolo · O = cidade origem · P = UF origem · T = cidade destino · U = UF destino
function mapSmRow(row){
  return {
    protocolo: cell(row,'F'),
    oCidade:   cell(row,'O'),
    oUF:       cell(row,'P'),
    dCidade:   cell(row,'T'),
    dUF:       cell(row,'U')
  };
}

// Aba Ocorrências: A = protocolo · O = ocorrência (motivo em sistema)
function mapOcorrenciaRow(row){
  // A=protocolo · K=origem do trecho · L=destino do trecho · O=incidência (ocorrência)
  // A = Rostering ID · K/L = origem/destino · O = Incidência · Q = Causa raíz do incidente
  return { protocolo: cell(row,'A'), oOrigem: cell(row,'K'), oDestino: cell(row,'L'), ocorrencia: cell(row,'O'), causaRaiz: cell(row,'Q') };
}

// Aba Base (fonte central). Chave = Rostering ID (col B). Colunas por POSIÇÃO:
// A = Route ID · B = Rostering ID · C = Serviço · T = Origem ATD (saída real) ·
// AM = Estado (Pendente/Em andamento/Finalizado/Cancelado) · AN = Substatus · AQ = Causa raiz do incidente
function mapBaseRow(row){
  return {
    protocolo: cell(row,'B'),   // Rostering ID — chave de comunicação
    routeId:   cell(row,'A'),   // Route ID — reserva
    servico:   cell(row,'C'),   // nomenclatura
    origem:    cell(row,'O'),   // origem
    destino:   cell(row,'X'),   // destino
    preCheckOrigem:  cell(row,'V'),   // V = pré check-in na origem (chegou no CD de saída)
    destinoETA:      cell(row,'Y'),   // Y = ETA no destino (prazo de chegada no cliente)
    destinoATA:      cell(row,'Z'),   // Z = chegou de verdade no destino (ATA)
    fimDescarga:     cell(row,'AA'),  // AA = fim do descarregamento (Destino ATD)
    prazoDescarga:   cell(row,'AB'),  // AB = prazo pra descarregar/sair do destino (Destino ETD)
    preCheckDestino: cell(row,'AF'),  // AF = pré check-in no destino (chegou no CD cliente)
    origemETA: cell(row,'P'),   // deveria chegar na origem (ETA)
    origemATA: cell(row,'Q'),   // chegou de verdade na origem (ATA)
    origemETD: cell(row,'S'),   // horário de saída PROGRAMADO da origem (deveria sair)
    origemATD: cell(row,'T'),   // horário real que saiu da origem
    estado:    cell(row,'AM'),  // Pendente = ainda não iniciou
    substatus: cell(row,'AN'),
    pacotes:   parseNum(cell(row,'AK')),  // AK = pacotes (reversa com pacotes vira prioritária)
    causaRaiz: cell(row,'AQ'),
    trecho:    parseInt(cell(row,'N'), 10),   // N = nº do trecho
    // movimentação de carga do trecho (mesmas colunas do script DOCS.gs): pickups e dropoffs
    pickup:    ['AW','AY','BA','BC','BE','BG','BI'].reduce((s,c) => s + (parseNum(cell(row,c)) || 0), 0),
    dropoff:   ['AX','AZ','BB','BD','BF','BH','BJ'].reduce((s,c) => s + (parseNum(cell(row,c)) || 0), 0)
  };
}

// Aba Links: A = cidade/nome da sigla · B = sigla · E = endereço escrito · G = link do Maps
// Do link do Maps tentamos extrair as coordenadas exatas (@lat,lon), quando presentes.
function mapLinkRow(row){
  const maps = String(cell(row,'G'));
  let lat = null, lon = null;
  // 1) coluna H = "lat, lon" (preenchida pelo script de coordenadas) — prioridade
  const hm = String(cell(row,'H')).match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
  if(hm){ lat = +hm[1]; lon = +hm[2]; }
  else {
    // 2) extrai do link do Maps: pin exato (!3d!4d) ou centro do mapa (@lat,lon)
    const m = maps.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || maps.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if(m){ lat = +m[1]; lon = +m[2]; }
  }
  return {
    sigla:    cell(row,'B'),
    nome:     cell(row,'A'),
    endereco: cell(row,'E'),   // endereço escrito (rua, número)
    maps:     maps,            // link do Google Maps
    lat,
    lon
  };
}

// Aba Origem-destino: liga a NOMENCLATURA (F) às siglas/nomes de origem e destino.
// B = sigla origem · C = nome origem · D = sigla destino · E = nome destino · F = nomenclatura (chave)
function mapOdRow(row){
  return {
    oSigla:     cell(row,'B'),
    oNome:      cell(row,'C'),
    dSigla:     cell(row,'D'),
    dNome:      cell(row,'E'),
    nomenclatura: cell(row,'F'),
    rotaH:      cell(row,'H'),   // H = ROTA (nomenclatura que casa com o tipo)
    tipoI:      cell(row,'I')    // I = TIPO da rota (EXPRESSO, REV EXP, URBANO...)
  };
}

/* ---- Carregamento a partir do Sheets ------------------------------------ */
const SHEET_MAP = {
  eta:        { key:'eta',        mapper: mapEtaRow },
  etd:        { key:'etd',        mapper: mapEtdRow },
  xpt:        { key:'xpt',        mapper: mapXptRow },
  validacao:  { key:'validacao',  mapper: mapValRow },
  sm:         { key:'sm',         mapper: mapSmRow },
  ocorrencias:{ key:'ocorrencias',mapper: mapOcorrenciaRow },
  base:       { key:'base',       mapper: mapBaseRow },
  links:      { key:'links',      mapper: mapLinkRow },
  od:         { key:'od',         mapper: mapOdRow },
  acompCpt:   { key:'acompCpt',   mapper: mapAcompRow }
};

async function fetchTab(name){
  const url = SHEET_CSV[name];
  if(!url) return null; // aba sem URL configurada → mantém o que já tem
  const res = await fetch(url, { cache: 'no-store' });
  if(!res.ok) throw new Error(`HTTP ${res.status} ao buscar aba ${name}`);
  const text = await res.text();
  const rows = parseCsv(text);
  return rows.map(SHEET_MAP[name].mapper);
}

// Busca todas as abas configuradas. Falha de uma aba não derruba as outras.
// Shopee/Amazon: busca os CSVs ETA/ETD da operação, traduz pelo adaptador (ops/<op>.js)
// e grava em OPS_DATA. Devolve a lista de problemas (HTTP, coluna que sumiu).
async function carregarOperacao(op){
  const o = OPERACOES[op], ad = window[o.adaptador], erros = [];
  if(!operacaoDisponivel(op) || !ad) return erros;
  await Promise.all(['eta','etd'].map(async tab => {
    try {
      const res = await fetch(o.csv[tab], { cache:'no-store' });
      if(!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = parseCsv(await res.text());
      if(rows.length){
        const falta = ad.faltando(tab, Object.keys(rows[0]));
        if(falta.length) erros.push(`${o.rotulo} ${tab.toUpperCase()}: coluna não encontrada (${falta.join(', ')})`);
      }
      const map = tab === 'eta' ? ad.mapEta : ad.mapEtd;
      OPS_DATA[op][tab] = rows.map(map).filter(d => d.protocolo && !d.cancelada);
    } catch(e){
      erros.push(`${o.rotulo} ${tab.toUpperCase()}: ${e.message || e}`);   // mantém o que já tinha
    }
  }));
  return erros;
}
function carregarOperacoes(){
  return Promise.all(Object.keys(OPS_DATA).map(carregarOperacao)).then(l => [].concat(...l));
}

async function loadFromSheets(){
  const names = Object.keys(SHEET_MAP);
  const opsP = carregarOperacoes();
  const results = await Promise.allSettled(names.map(fetchTab));
  const errors = [];
  results.forEach((r, i) => {
    const name = names[i];
    if(r.status === 'fulfilled'){
      if(Array.isArray(r.value)) DASHBOARD_DATA[SHEET_MAP[name].key] = r.value;
    } else {
      errors.push(`${name}: ${r.reason && r.reason.message ? r.reason.message : r.reason}`);
    }
  });
  DASHBOARD_DATA.lastUpdate = new Date().toISOString();
  DASHBOARD_DATA._lastSyncMs = Date.now();
  errors.push(...await opsP);
  DASHBOARD_DATA._loadErrors = errors;
  if(errors.length) throw new Error(errors.join(' · '));
}

function hasSheetUrls(){
  return Object.values(SHEET_CSV).some(u => u && u.trim());
}

/* =========================================================================
   DISTÂNCIA Origem (N) → Destino (O) via geocodificação gratuita
   -------------------------------------------------------------------------
   Nominatim (geocode) + OSRM (rota rodoviária), com cache em localStorage.
   Usado para a % concluída da barra: (total - kmFaltante) / total.
   Respeita ~1 req/seg do Nominatim; cada par é resolvido uma única vez.
   ========================================================================= */
// agrupa os redesenhos disparados pela geocodificação (no máximo 1 a cada ~1,2s)
let _distRenderTimer = null;
function scheduleDistRender(){
  if(_distRenderTimer) return;
  _distRenderTimer = setTimeout(() => {
    _distRenderTimer = null;
    if(typeof refreshEtd === 'function') refreshEtd();
    const v = document.getElementById('view-mapa');
    if(v && v.style.display !== 'none' && typeof renderFleetMap === 'function') renderFleetMap();
  }, 1200);
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function cleanLocation(name){
  // "Cajamar - SP" -> "Cajamar, SP" ; remove sufixos de hub comuns
  return String(name||'').replace(/\s*-\s*/g, ', ').replace(/\s+/g,' ').trim();
}

const DIST = {
  geo: {},     // nomeNormalizado -> {lat,lon} | 'FAIL'
  pair: {},    // "o||d" -> km (number) | 'FAIL'
  geom: {},    // "o||d" -> [[lat,lon],...] (geometria da rota OSRM) | 'FAIL'
  queue: [],
  running: false,

  load(){
    try {
      this.geo  = JSON.parse(localStorage.getItem('dhl_geo')  || '{}');
      this.pair = JSON.parse(localStorage.getItem('dhl_pair') || '{}');
      this.geom = JSON.parse(localStorage.getItem('dhl_geom') || '{}');
    } catch(e){ this.geo = {}; this.pair = {}; this.geom = {}; }
  },
  save(){
    try {
      localStorage.setItem('dhl_geo',  JSON.stringify(this.geo));
      localStorage.setItem('dhl_pair', JSON.stringify(this.pair));
      localStorage.setItem('dhl_geom', JSON.stringify(this.geom));
    } catch(e){}
  },
  key(o,d){ return normKey(o) + '||' + normKey(d); },

  // injeta coordenadas exatas (vindas do link do Maps) no cache, sem chamar Nominatim
  seed(name, c){
    if(!name || !c || c.lat == null || c.lon == null) return;
    const nk = normKey(name);
    const cur = this.geo[nk];
    if(cur && cur !== 'FAIL' && Math.abs(cur.lat - c.lat) < 1e-6 && Math.abs(cur.lon - c.lon) < 1e-6) return;
    this.geo[nk] = { lat: +c.lat, lon: +c.lon };
    this.save();
  },

  // km do par (número) ou null se ainda não resolvido
  get(o,d){
    if(!o || !d) return null;
    const v = this.pair[this.key(o,d)];
    return (typeof v === 'number') ? v : null;
  },
  // 'ok' | 'fail' | 'pending'
  statusOf(o,d){
    if(!o || !d) return 'fail';
    const v = this.pair[this.key(o,d)];
    if(typeof v === 'number') return 'ok';
    if(v === 'FAIL') return 'fail';
    return 'pending';
  },
  geomOf(o,d){
    if(!o || !d) return null;
    const g = this.geom[this.key(o,d)];
    return Array.isArray(g) ? g : null;
  },
  enqueue(o,d){
    if(!o || !d) return;
    const k = this.key(o,d);
    if(this.pair[k] !== undefined && this.geom[k] !== undefined) return; // km + geometria resolvidos
    if(this.queue.some(q => q.k === k)) return;     // já na fila
    this.queue.push({ o, d, k });
    this.run();
  },
  async run(){
    if(this.running) return;
    this.running = true;
    while(this.queue.length){
      const { o, d, k } = this.queue.shift();
      try {
        const a = await this.geocode(o);
        const b = await this.geocode(d);
        if(a && b){
          const rt = await this.route(a, b);
          this.pair[k] = (rt && rt.km != null) ? rt.km : 'FAIL';
          this.geom[k] = (rt && rt.coords) ? rt.coords : 'FAIL';
        } else {
          this.pair[k] = 'FAIL'; this.geom[k] = 'FAIL';
        }
      } catch(e){ this.pair[k] = 'FAIL'; this.geom[k] = 'FAIL'; }
      this.save();
      scheduleDistRender();   // re-render agrupado (evita tempestade de redesenho)
    }
    this.running = false;
  },
  async geocode(name){
    const nk = normKey(name);
    if(this.geo[nk]) return this.geo[nk] === 'FAIL' ? null : this.geo[nk];
    await sleep(1100); // política de uso do Nominatim
    const q = encodeURIComponent(cleanLocation(name) + ', Brasil');
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${q}`;
    const r = await fetch(url, { headers: { 'Accept':'application/json' } });
    const j = await r.json();
    if(j && j[0]){
      const c = { lat: +j[0].lat, lon: +j[0].lon };
      this.geo[nk] = c; this.save(); return c;
    }
    this.geo[nk] = 'FAIL'; this.save(); return null;
  },
  async route(a,b){
    const url = `https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=simplified&geometries=geojson`;
    const r = await fetch(url);
    const j = await r.json();
    if(j && j.routes && j.routes[0]){
      const rt = j.routes[0];
      const coords = (rt.geometry && rt.geometry.coordinates)
        ? rt.geometry.coordinates.map(c => [c[1], c[0]])   // [lon,lat] -> [lat,lon]
        : null;
      return { km: Math.round(rt.distance / 1000), coords };
    }
    return null;
  }
};

// ponto sobre a polilinha da rota a uma fração (0..1) da distância total
function haversineKm(a, b){
  const R = 6371, toRad = x => x * Math.PI / 180;
  const dLat = toRad(b[0]-a[0]), dLon = toRad(b[1]-a[1]);
  const s = Math.sin(dLat/2)**2 + Math.cos(toRad(a[0]))*Math.cos(toRad(b[0]))*Math.sin(dLon/2)**2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
function pointAlong(coords, frac){
  if(!coords || coords.length < 2) return coords && coords[0];
  let total = 0; const seg = [];
  for(let i=1;i<coords.length;i++){ const dseg = haversineKm(coords[i-1], coords[i]); seg.push(dseg); total += dseg; }
  let target = Math.max(0, Math.min(1, frac)) * total, acc = 0;
  for(let i=0;i<seg.length;i++){
    if(acc + seg[i] >= target){
      const t = seg[i] ? (target - acc) / seg[i] : 0;
      return [ coords[i][0] + t*(coords[i+1][0]-coords[i][0]), coords[i][1] + t*(coords[i+1][1]-coords[i][1]) ];
    }
    acc += seg[i];
  }
  return coords[coords.length-1];
}
/* fim do app.js — painel de tracking DHL × Mercado Livre */
