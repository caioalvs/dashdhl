/* Adaptador Amazon: linha do CSV ("Controle de turno Amazon", abas ETA e ETD)
   → mesmo objeto que mapEtaRow/mapEtdRow do MELI, já classificado.
   Lê tudo pelo NOME do cabeçalho. Chave da rota = VRID.
   Depende de ops/util.js (pick, indexRow, parseDateBR, parseNum) e ops/regras.js. */
(function(g){
  const NA = v => /^#(n\/?a|ref!?|value!?|div\/0!?|error!?|name\?)$/i.test(String(v||'').trim());
  const txt = (x, al) => { const v = pick(x, al); return NA(v) ? '' : v; };
  // data como texto BR ou, se a célula estiver formatada como número, serial do Sheets (46364,14861)
  const dt  = (x, al) => {
    const v = txt(x, al), m = v.match(/^(\d{5})(?:[.,](\d+))?$/);
    if(!m) return parseDateBR(v);
    const seg = Math.round(parseFloat('0.' + (m[2] || '0')) * 86400);
    return new Date(1899, 11, 30 + (+m[1]), 0, 0, seg).toISOString();
  };
  const num = (x, al) => { const v = txt(x, al); return /^[\d.,\-\s]+$/.test(v) ? parseNum(v) : null; };

  const ESPERADOS = {
    eta: ['VRID','Nomenclatura','Motorista','Cavalo','ETA ORIGEM','Bipagem Real','ETA 2ª COLETA','BIPAGEM 2ª COLETA','CPT PROGAMADO','Status de execução da carga','ORIGEM','DESTINO','Tipo_Viagem','CPT REAL','Status emissão'],
    etd: ['VRID','Nomenclatura','Cavalo','CPT Programado','CPT Real','ETA_Destino 1','ETA_Destino 2','ETA_Destino 3','Status de execução da carga','Origem','Destino','Tipo_Viagem','SM','Status SM','Posição','KM faltante','Km/H(Média)','Velocidade','Pacotes']
  };
  function faltando(tab, headers){
    const tem = new Set((headers || []).map(normKey));
    return ESPERADOS[tab].filter(h => !tem.has(normKey(h)));
  }

  function mapEta(row){
    const x = indexRow(row);
    const status = txt(x, ['status de execucao da carga','status']);
    const d = {
      protocolo:  txt(x, ['vrid']),
      rota:       txt(x, ['nomenclatura']),
      motorista:  txt(x, ['motorista']),
      placa:      txt(x, ['cavalo']),
      origem:     txt(x, ['origem']),
      destino:    txt(x, ['destino']),
      horarioMax: dt(x, ['eta origem']),
      horarioReal: dt(x, ['bipagem real']),
      segundaBipagem:     txt(x, ['eta 2a coleta','eta 2 coleta']),
      segundaBipagemReal: txt(x, ['bipagem 2a coleta','bipagem 2 coleta']),
      cpt:        dt(x, ['cpt progamado','cpt programado']),
      cptReal:    dt(x, ['cpt real']),
      status:     status,
      statusEmissao: txt(x, ['status emissao']),
      tipoRota:   txt(x, ['tipo viagem']),
      cancelada:  /cancel/i.test(status),
      ehXpt: false, ocorrencia: '', causaRaiz: ''
    };
    classificarEta(d);
    return d;
  }

  function mapEtd(row){
    const x = indexRow(row);
    const status = txt(x, ['status de execucao da carga','status']);
    const cptReal = dt(x, ['cpt real']);
    const finalizada = /conclu|cancel/i.test(status);
    const naoIniciada = !finalizada && (/n[aã]o iniciad/i.test(status) || !cptReal);
    let kmMedio = num(x, ['km h media','km h medio']);
    if(naoIniciada) kmMedio = null;   // não saiu da origem: km/h da planilha não vale (igual MELI)
    // destino final = último ETA_Destino preenchido (3 → 2 → 1)
    const etaDestino = dt(x, ['eta destino 3']) || dt(x, ['eta destino 2']) || dt(x, ['eta destino 1']);
    const statusSM = txt(x, ['status sm']);
    const d = {
      protocolo:  txt(x, ['vrid']),
      rota:       txt(x, ['nomenclatura']),
      placa:      txt(x, ['cavalo']),
      motorista:  txt(x, ['motorista']),
      origem:     txt(x, ['origem','sgl origem']),
      destino:    txt(x, ['destino','sgl destino']),
      cpt:        dt(x, ['cpt programado','cpt progamado']),
      cptReal:    cptReal,
      etaDestino: etaDestino,
      status:     status,
      statusSM:   statusSM,
      sm:         txt(x, ['sm']),
      posicaoAtual: txt(x, ['posicao']),
      kmFaltante: num(x, ['km faltante']),
      kmMedio:    kmMedio,
      velocidadeAtual: num(x, ['velocidade']),
      pacotes:    num(x, ['pacotes']),
      substatus:  txt(x, ['atraso calculado']),
      tipoRota:   txt(x, ['tipo viagem']),
      finalizada: finalizada,
      cancelada:  /cancel/i.test(status),
      naoIniciada: naoIniciada,
      naoPrioritaria: false, ehXpt: false, ocorrencia: '', causaRaiz: txt(x, ['causa raiz'])
    };
    d.parado = /parad/i.test(statusSM);
    classificarEtd(d);
    return d;
  }

  const AMAZON = { mapEta, mapEtd, faltando, ESPERADOS };
  g.AMAZON = AMAZON;
  if (typeof module !== 'undefined') module.exports = { AMAZON };
})(typeof window !== 'undefined' ? window : globalThis);
