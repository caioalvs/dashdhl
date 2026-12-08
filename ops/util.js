/* Helpers de leitura do CSV (nome de coluna, data e número em formato BR).
   Usados pelo app.js (MELI) e pelos adaptadores ops/shopee.js e ops/amazon.js.
   Funcionam no navegador (globais) e no node (module.exports, pros testes). */
(function(g){
  // "Km/H(Média)" -> "km h media"
  function normKey(s){
    return String(s||'')
      .toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g,'') // tira acentos
      .replace(/[^a-z0-9]+/g,' ').trim();
  }

  // Constrói um índice {chaveNormalizada: valor} uma vez por linha
  function indexRow(row){
    const idx = {};
    Object.keys(row).forEach(k => { idx[normKey(k)] = row[k]; });
    return idx;
  }

  // pick(idx, ['eta origem','eta','horario'], '') — primeiro alias que existir e não-vazio
  function pick(idx, aliases, fallback=''){
    for(const a of aliases){
      const v = idx[normKey(a)];
      if(v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
    }
    return fallback;
  }

  // Aceita "18/06/2026 04:00", "18/06 04:00", "2026-06-18T04:00", "2026-06-18 04:00:00"
  function parseDateBR(v){
    if(!v) return null;
    const s = String(v).trim();
    if(!s || /^#n\/?a$/i.test(s)) return null;
    // já ISO?
    if(/^\d{4}-\d{2}-\d{2}/.test(s)){
      const d = new Date(s.replace(' ', 'T'));
      return isNaN(d) ? null : d.toISOString();
    }
    // dd/mm[/aaaa] [hh:mm[:ss]]
    const m = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s*(?:(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if(m){
      const dd = +m[1], mm = +m[2];
      let yy = m[3] ? +m[3] : new Date().getFullYear();
      if(yy < 100) yy += 2000;
      const hh = m[4] ? +m[4] : 0, mi = m[5] ? +m[5] : 0, ss = m[6] ? +m[6] : 0;
      const d = new Date(yy, mm-1, dd, hh, mi, ss);
      return isNaN(d) ? null : d.toISOString();
    }
    const d = new Date(s);
    return isNaN(d) ? null : d.toISOString();
  }

  // "1.234" -> 1234 ; "1.234,5" -> 1234.5 ; "" / "#N/A" -> null
  function parseNum(v){
    if(v === null || v === undefined) return null;
    let s = String(v).trim();
    if(!s || /^#n\/?a$/i.test(s) || /sem/i.test(s)) return null;
    s = s.replace(/[^\d.,\-]/g,'');
    if(!s || s === '-' ) return null;
    if(s.includes(',')){                       // formato BR: ponto = milhar, vírgula = decimal
      s = s.replace(/\./g,'').replace(',', '.');
    } else if(/^-?\d{1,3}(\.\d{3})+$/.test(s)){ // só pontos em grupos de 3 = separador de milhar (ex.: 2.895, 1.234.567)
      s = s.replace(/\./g,'');
    }                                          // demais casos com 1 ponto = decimal (ex.: 12.5)
    const n = parseFloat(s);
    return isNaN(n) ? null : n;
  }

  function isNA(v){ const s = String(v == null ? '' : v).trim(); return !s || s === '0' || /^#n\/?a$/i.test(s); }

  const api = { normKey, indexRow, pick, parseDateBR, parseNum, isNA };
  Object.assign(g, api);
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
