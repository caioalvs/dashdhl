// Adaptador Shopee (ops/shopee.js). Rodar: node tests/shopee.test.js
// Cabeçalhos reais da "Controle de turno Shopee" (08/12/2026); valores inventados.
const assert = require('assert');
require('../ops/util.js');
require('../ops/regras.js');
const { SHOPEE } = require('../ops/shopee.js');

const ETA_H = ['LT','NOMENCLATURA','Origem x Destino','MOTORISTA','Cavalo','Carreta','ASP x Programação','Frotista','ETA ORIGEM','Bipagem Real','CPT PROGAMADO','Status','Liberação Pamcary','CHECKLIST','SM GR','ORIGEM','DESTINO','Posiçao','Ultima posição','Velocidade','ESPELHAMENTO','PRÉ-ALERTA','Previsão/chegada','CPT REAL','Status emissão','Obs','Status ASP','Divergência ASP x DBLH','SIGLA ORIGEM','SIGLA DESTINO'];
const ETD_H = ['PROTOCOLO','Nomenclatura','Motorista','Cavalo','Carreta','CPT PROGRAMADO','CPT REAL','ETD PROGAMADO','Status','SIGLAORIGEM','SIGLA DESTINO','ORIGEM','DESTINO','SM','Status SM','Posição','Ultima posição','Validação SM','KM faltante','Km/H(Média)','Velocidade','Pacotes','PREVISÃO','Atraso Calculado','Causa raiz','Documentação','PARADA','Observações','CONCAT BASE','CONCAT SM','Próxima parada','ETA próxima parada'];
const row = (h, v) => { const o = {}; h.forEach(k => { o[k] = v[k] !== undefined ? v[k] : ''; }); return o; };

// ---- ETA
const eta = v => SHOPEE.mapEta(row(ETA_H, Object.assign({ LT:'LT0TEST1', 'NOMENCLATURA':'SPX TESTE', 'Cavalo':'ABC1D23', 'ORIGEM':'CIDADE A-SP', 'DESTINO':'CIDADE B-PR', 'Status':'FECHADA' }, v)));
let d = eta({ 'ETA ORIGEM':'08/12/2026 10:00:00', 'Bipagem Real':'08/12/2026 09:00:00' });
assert.strictEqual(d.protocolo, 'LT0TEST1');
assert.strictEqual(d.placa, 'ABC1D23');
assert.strictEqual(d.destino, 'CIDADE B-PR');
assert.strictEqual(d.classificacao, 'verde');
d = eta({ 'ETA ORIGEM':'08/12/2026 10:00:00', 'Bipagem Real':'08/12/2026 10:20:00' });
assert.strictEqual(d.classificacao, 'vermelho'); assert.strictEqual(d.atrasoMin, 20);
d = eta({ 'ETA ORIGEM':'08/12/2026 10:00:00', 'Bipagem Real':'' });
assert.strictEqual(d.classificacao, 'cinza');
d = eta({ 'ETA ORIGEM':'#N/A', 'Bipagem Real':'08/12/2026 09:00:00' });
assert.strictEqual(d.horarioMax, null); assert.strictEqual(d.classificacao, 'cinza');
d = eta({ 'ETA ORIGEM':'08/12/2026 10:00:00', 'Bipagem Real':'CANCELADO', 'Status':'CANCELADO' });
assert.strictEqual(d.horarioReal, null); assert.strictEqual(d.cancelada, true);

// ---- ETD
const etd = v => SHOPEE.mapEtd(row(ETD_H, Object.assign({ PROTOCOLO:'LT0TEST2', 'Nomenclatura':'SPX TESTE', 'Cavalo':'ABC1D23', 'DESTINO':'CIDADE B-PR', 'Status':'FECHADA', 'CPT REAL':'08/12/2026 08:00:00', 'ETD PROGAMADO':'08/12/2026 20:00:00', 'Status SM':'EM VIAGEM' }, v)));
d = etd({ 'Km/H(Média)':'58' });
assert.strictEqual(d.kmMedio, 58); assert.strictEqual(d.risco, 'vermelho'); assert.strictEqual(d.finalizada, false);
assert.strictEqual(d.protocolo, 'LT0TEST2'); assert.strictEqual(d.destino, 'CIDADE B-PR');
assert.ok(d.etaDestino && d.etaDestino.startsWith('2026-12-08'));
d = etd({ 'Km/H(Média)':'45', 'Pacotes':'1.234' });
assert.strictEqual(d.risco, 'verde'); assert.strictEqual(d.pacotes, 1234);
d = etd({ 'Status':'CANCELADO', 'Status SM':'CANCELADO', 'Km/H(Média)':'CANCELADO' });
assert.strictEqual(d.finalizada, true); assert.strictEqual(d.cancelada, true);
d = etd({ 'Status SM':'FINALIZADO', 'Km/H(Média)':'0' });
assert.strictEqual(d.finalizada, true);
d = etd({ 'CPT REAL':'', 'Km/H(Média)':'0' });     // não saiu da origem
assert.strictEqual(d.naoIniciada, true); assert.strictEqual(d.kmMedio, null); assert.strictEqual(d.risco, 'cinza');
d = etd({ 'CPT REAL':'', 'Km/H(Média)':'48' });    // planilha calcula km/h, mas não saiu
assert.strictEqual(d.naoIniciada, true); assert.strictEqual(d.kmMedio, null); assert.strictEqual(d.risco, 'cinza');
d = etd({ 'Velocidade':'#N/A', 'Km/H(Média)':'50' });
assert.strictEqual(d.velocidadeAtual, null); assert.strictEqual(d.risco, 'amarelo');

// ---- cabeçalho ausente: não quebra, campo vazio e aparece em faltando()
const semKm = {}; ETD_H.filter(h => h !== 'Km/H(Média)').forEach(h => semKm[h] = h === 'PROTOCOLO' ? 'LT0TEST3' : '');
d = SHOPEE.mapEtd(semKm);
assert.strictEqual(d.kmMedio, null); assert.strictEqual(d.risco, 'cinza');
assert.deepStrictEqual(SHOPEE.faltando('etd', Object.keys(semKm)), ['Km/H(Média)']);
assert.deepStrictEqual(SHOPEE.faltando('eta', ETA_H), []);

console.log('ok shopee');
