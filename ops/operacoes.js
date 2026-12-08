/* Registro das operações do painel. O botão de uma operação só aparece quando
   ela tem as URLs de CSV preenchidas (MELI usa o SHEET_CSV do app.js).
   abas: 'todas' ou a lista de data-tab que a operação mostra. */
(function(g){
  const OPERACOES = {
    meli:   { rotulo:'MELI',   chave:'Protocolo', abas:'todas',      csv:null },
    shopee: { rotulo:'Shopee', chave:'LT',        abas:['eta','etd'], csv:{
      eta:'https://docs.google.com/spreadsheets/d/e/2PACX-1vS_KSiKUvEgFK6xp6bg71C0RPBMMYjgOZDf_FkaNV57LS8fdmCKZaUpRAfSHOSag3B4O-PDF074I0c-/pub?single=true&output=csv&gid=1086792022',
      etd:'https://docs.google.com/spreadsheets/d/e/2PACX-1vS_KSiKUvEgFK6xp6bg71C0RPBMMYjgOZDf_FkaNV57LS8fdmCKZaUpRAfSHOSag3B4O-PDF074I0c-/pub?single=true&output=csv&gid=35212617' }, adaptador:'SHOPEE' },
    amazon: { rotulo:'Amazon', chave:'VRID',      abas:['eta','etd'], csv:{
      eta:'https://docs.google.com/spreadsheets/d/e/2PACX-1vQXYmvwgd23oxzZ3uKlEtR4rOhRxYQO_C-CW38oqZxak8ay_ZAmSDZBdTN82f0V6IizSq8Er5QNFBk3/pub?single=true&output=csv&gid=1647495398',
      etd:'https://docs.google.com/spreadsheets/d/e/2PACX-1vQXYmvwgd23oxzZ3uKlEtR4rOhRxYQO_C-CW38oqZxak8ay_ZAmSDZBdTN82f0V6IizSq8Er5QNFBk3/pub?single=true&output=csv&gid=1235963978' }, adaptador:'AMAZON' }
  };
  // true se a operação pode ser escolhida (MELI sempre; as outras com as 2 URLs)
  function operacaoDisponivel(op){
    const o = OPERACOES[op];
    if(!o) return false;
    if(!o.csv) return true;
    return !!(o.csv.eta && o.csv.etd);
  }
  const api = { OPERACOES, operacaoDisponivel };
  Object.assign(g, api);
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
