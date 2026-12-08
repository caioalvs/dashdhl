/* Regras de prazo (ETA) e de risco por km/h (ETD), iguais nas 3 operações.
   Depende de parseDateBR (ops/util.js). */
(function(g){
  // ETA: no prazo se chegada real < horário máximo; atrasado se >=; aguardando se vazio.
  // Rota com 2ª coleta só sai de "aguardando" quando bipou as duas.
  function classificarEta(d){
    const bipou1 = !!d.horarioReal;
    d.tem2Coleta = !!parseDateBR(d.segundaBipagem);
    const bipou2 = !!parseDateBR(d.segundaBipagemReal);
    d.coletasCompletas = bipou1 && (!d.tem2Coleta || bipou2);
    let cls = 'cinza', txt = 'Aguardando chegada';
    d.atrasoMin = null;
    if(d.coletasCompletas && d.horarioMax){
      const diff = (new Date(d.horarioReal) - new Date(d.horarioMax)) / 60000; // minutos
      if(diff < 0){ cls = 'verde'; txt = 'No prazo'; }
      else { cls = 'vermelho'; txt = 'Atrasado'; d.atrasoMin = Math.round(diff); }
    } else if(bipou1 && d.tem2Coleta && !bipou2){
      txt = 'Aguardando 2ª coleta';   // 1ª bipada, falta a 2ª
    }
    d.classificacao = cls;
    d.classificacaoTexto = txt;
  }

  // ETD: faixa pelo km/h médio necessário. Negativo = cálculo estourou (já passou do prazo).
  function classificarEtd(d){
    let cls = 'cinza', txt = 'Sem dado';
    const q = d.kmMedio;
    d.kmNegativo = (q != null && q < 0);
    if(q != null){
      if(q < 0)        { cls = 'vermelho'; txt = 'Possível atraso'; }
      else if(q <= 46) { cls = 'verde';    txt = 'No prazo'; }
      else if(q <= 55) { cls = 'amarelo';  txt = 'Risco'; }
      else             { cls = 'vermelho'; txt = 'Possível atraso'; }
    }
    d.risco = cls;
    d.riscoTexto = txt;
  }

  const api = { classificarEta, classificarEtd };
  Object.assign(g, api);
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
