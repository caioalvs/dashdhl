/* Adaptador Shopee: linha do CSV ("Controle de turno Shopee", abas ETA-CPT e ETD)
   → mesmo objeto que mapEtaRow/mapEtdRow do MELI, já classificado.
   Lê tudo pelo NOME do cabeçalho (a planilha muda de letra com frequência).
   Depende de ops/util.js (pick, indexRow, parseDateBR, parseNum) e ops/regras.js. */
(function(g){
  const NA = v => /^#(n\/?a|ref!?|value!?|div\/0!?|error!?|name\?)$/i.test(String(v||'').trim());
  const txt = (x, al) => { const v = pick(x, al); return NA(v) ? '' : v; };
  const dt  = (x, al) => parseDateBR(txt(x, al));
  const num = (x, al) => { const v = txt(x, al); return /^[\d.,\-\s]+$/.test(v) ? parseNum(v) : null; };

  // cabeçalhos que o adaptador usa (aviso de "coluna sumiu" na saúde dos dados)
  const ESPERADOS = {
    eta: ['LT','NOMENCLATURA','MOTORISTA','Cavalo','ETA ORIGEM','Bipagem Real','CPT PROGAMADO','Status','ORIGEM','DESTINO','CPT REAL','Status emissão'],
    etd: ['PROTOCOLO','Nomenclatura','Cavalo','CPT PROGRAMADO','CPT REAL','ETD PROGAMADO','Status','ORIGEM','DESTINO','SM','Status SM','Posição','KM faltante','Km/H(Média)','Velocidade','Pacotes','Atraso Calculado','PARADA']
  };
  function faltando(tab, headers){
    const tem = new Set((headers || []).map(normKey));
    return ESPERADOS[tab].filter(h => !tem.has(normKey(h)));
  }

  function mapEta(row){
    const x = indexRow(row);
    const status = txt(x, ['status']);
    const d = {
      protocolo:  txt(x, ['lt']),
      rota:       txt(x, ['nomenclatura','origem x destino']),
      motorista:  txt(x, ['motorista']),
      placa:      txt(x, ['cavalo','veiculo']),
      origem:     txt(x, ['origem']),
      destino:    txt(x, ['destino']),
      horarioMax: dt(x, ['eta origem']),
      horarioReal: dt(x, ['bipagem real','horario chegada']),
      cpt:        dt(x, ['cpt progamado','cpt programado']),
      cptReal:    dt(x, ['cpt real']),
      status:     status,
      statusEmissao: txt(x, ['status emissao']),
      tipoRota:   txt(x, ['tipo de viagem','tipo']),
      segundaBipagem: '', segundaBipagemReal: '',
      cancelada:  /cancel/i.test(status),
      ehXpt: false, ocorrencia: '', causaRaiz: ''
    };
    classificarEta(d);
    return d;
  }

  function mapEtd(row){
    const x = indexRow(row);
    const status = txt(x, ['status']), statusSM = txt(x, ['status sm']);
    const cptReal = dt(x, ['cpt real']);
    let kmMedio = num(x, ['km h media','km h medio']);
    const naoIniciada = !cptReal && !/cancel|finaliz/i.test(status + ' ' + statusSM);
    if(naoIniciada) kmMedio = null;   // não saiu da origem: km/h da planilha não vale (igual MELI)
    const d = {
      protocolo:  txt(x, ['protocolo','lt']),
      rota:       txt(x, ['nomenclatura']),
      placa:      txt(x, ['cavalo','veiculo']),
      motorista:  txt(x, ['motorista']),
      origem:     txt(x, ['origem']),
      destino:    txt(x, ['destino']),
      cpt:        dt(x, ['cpt programado','cpt progamado']),
      cptReal:    cptReal,
      etaDestino: dt(x, ['etd progamado','etd programado']),
      status:     status,
      statusSM:   statusSM,
      sm:         txt(x, ['sm']),
      posicaoAtual: txt(x, ['posicao','posiçao']),
      kmFaltante: num(x, ['km faltante']),
      kmMedio:    kmMedio,
      velocidadeAtual: num(x, ['velocidade']),
      pacotes:    num(x, ['pacotes']),
      substatus:  txt(x, ['atraso calculado']),
      parada:     txt(x, ['parada']),
      tipoRota:   txt(x, ['tipo de viagem','tipo']),
      finalizada: /cancel|finaliz/i.test(status + ' ' + statusSM),
      cancelada:  /cancel/i.test(status),
      naoIniciada: naoIniciada,
      naoPrioritaria: false, ehXpt: false, ocorrencia: '', causaRaiz: ''
    };
    d.parado = /parad/i.test(statusSM);
    classificarEtd(d);
    return d;
  }

  const SHOPEE = { mapEta, mapEtd, faltando, ESPERADOS };
  g.SHOPEE = SHOPEE;
  if (typeof module !== 'undefined') module.exports = { SHOPEE };
})(typeof window !== 'undefined' ? window : globalThis);
