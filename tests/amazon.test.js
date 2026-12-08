// Adaptador Amazon (ops/amazon.js). Rodar: node tests/amazon.test.js
// Cabeçalhos reais da "Controle de turno Amazon" (08/12/2026); valores inventados.
const assert = require('assert');
require('../ops/util.js');
require('../ops/regras.js');
const { AMAZON } = require('../ops/amazon.js');

const ETA_H = ['VRID','Nomenclatura','Motorista','Cavalo','Carreta','ETA ORIGEM','Bipagem Real','ETA 2ª COLETA','BIPAGEM 2ª COLETA','CPT PROGAMADO','Status de execução da carga','ORIGEM','DESTINO','Tipo_Viagem','SM BRK','Posiçao','Ultima posição','Velocidade','Previsão','Chegada real','CPT REAL','Status emissão','Obs','PREVENTIVO'];
const ETD_H = ['VRID','Nomenclatura','Motorista','Cavalo','Carreta','CPT Programado','CPT Real','ETA_Destino 1','Bipagem Destino 1','ETA_Destino 2','Bipagem Destino 2','ETA_Destino 3','Bipagem Destino 3','Status de execução da carga','Sgl.Origem','Sgl.Destino','Origem','Destino','Arco','Tipo_Viagem','SM','Status SM','Posição','Ultima posição','KM faltante','Km/H(Média)','Velocidade','Pacotes','PREVISÃO','Atraso Calculado','Causa raiz','Docs','Observações'];
const row = (h, v) => { const o = {}; h.forEach(k => { o[k] = v[k] !== undefined ? v[k] : ''; }); return o; };

// ---- ETA
const eta = v => AMAZON.mapEta(row(ETA_H, Object.assign({ VRID:'VTEST1', 'Nomenclatura':'CIDADE A-SP > CIDADE B-MG', 'Cavalo':'ABC1D23', 'ORIGEM':'XXX1', 'DESTINO':'YYY2', 'Status de execução da carga':'Em Andamento', 'ETA 2ª COLETA':'NÃO', 'BIPAGEM 2ª COLETA':'NÃO' }, v)));
let d = eta({ 'ETA ORIGEM':'08/12/2026 10:00', 'Bipagem Real':'08/12/2026 09:00' });
assert.strictEqual(d.protocolo, 'VTEST1'); assert.strictEqual(d.placa, 'ABC1D23'); assert.strictEqual(d.destino, 'YYY2');
assert.strictEqual(d.classificacao, 'verde'); assert.strictEqual(d.tem2Coleta, false);
d = eta({ 'ETA ORIGEM':'08/12/2026 10:00', 'Bipagem Real':'08/12/2026 09:00', 'ETA 2ª COLETA':'08/12/2026 12:00', 'BIPAGEM 2ª COLETA':'' });
assert.strictEqual(d.classificacao, 'cinza'); assert.strictEqual(d.classificacaoTexto, 'Aguardando 2ª coleta');
d = eta({ 'ETA ORIGEM':'08/12/2026 10:00', 'Bipagem Real':'08/12/2026 09:00', 'ETA 2ª COLETA':'08/12/2026 12:00', 'BIPAGEM 2ª COLETA':'08/12/2026 11:00' });
assert.strictEqual(d.classificacao, 'verde');
d = eta({ 'ETA ORIGEM':'08/12/2026 10:00', 'Bipagem Real':'08/12/2026 10:15' });
assert.strictEqual(d.classificacao, 'vermelho'); assert.strictEqual(d.atrasoMin, 15);
d = eta({ 'Status de execução da carga':'Cancelado' });
assert.strictEqual(d.cancelada, true);

// ---- ETD
const etd = v => AMAZON.mapEtd(row(ETD_H, Object.assign({ VRID:'VTEST2', 'Nomenclatura':'CIDADE A-SP > CIDADE B-MG', 'Cavalo':'ABC1D23 ', 'Destino':'CIDADE B-MG', 'Status de execução da carga':'Em Andamento', 'Status SM':'Em andamento', 'CPT Real':'08/12/2026 08:00' }, v)));
d = etd({ 'ETA_Destino 1':'08/12/2026 10:00', 'ETA_Destino 2':'08/12/2026 14:00', 'Km/H(Média)':'37' });
assert.ok(d.etaDestino && d.etaDestino === new Date(2026, 11, 8, 14, 0).toISOString());
assert.strictEqual(d.placa, 'ABC1D23'); assert.strictEqual(d.risco, 'verde'); assert.strictEqual(d.finalizada, false);
assert.strictEqual(d.pacotes, null);
d = etd({ 'ETA_Destino 1':'08/12/2026 10:00' });
assert.strictEqual(d.etaDestino, new Date(2026, 11, 8, 10, 0).toISOString());
d = etd({ 'Status de execução da carga':'Concluído' });
assert.strictEqual(d.finalizada, true); assert.strictEqual(d.cancelada, false);
d = etd({ 'Status de execução da carga':'Cancelado' });
assert.strictEqual(d.finalizada, true); assert.strictEqual(d.cancelada, true);
d = etd({ 'Status de execução da carga':'Não Iniciado', 'CPT Real':'', 'Km/H(Média)':'50' });   // não saiu
assert.strictEqual(d.naoIniciada, true); assert.strictEqual(d.kmMedio, null); assert.strictEqual(d.risco, 'cinza');
d = etd({ 'Km/H(Média)':'58' });
assert.strictEqual(d.risco, 'vermelho');
d = etd({ 'Status SM':'Sem vínculo no ELOG', 'Km/H(Média)':'50' });
assert.strictEqual(d.statusSM, 'Sem vínculo no ELOG'); assert.strictEqual(d.risco, 'amarelo');

d = etd({ 'CPT Real':'46364,14861', 'Km/H(Média)':'31' });   // célula formatada como número (serial de data)
assert.strictEqual(d.cptReal, new Date(2026, 11, 8, 3, 34).toISOString());
assert.strictEqual(d.naoIniciada, false); assert.strictEqual(d.risco, 'verde');

// ---- cabeçalho ausente
assert.deepStrictEqual(AMAZON.faltando('eta', ETA_H), []);
// 08/12/2026: planilha tirou "Status emissão" (painel não usa) — não é erro
assert.deepStrictEqual(AMAZON.faltando('eta', ETA_H.filter(h => h !== 'Status emissão')), []);
assert.deepStrictEqual(AMAZON.faltando('etd', ETD_H.filter(h => h !== 'Km/H(Média)')), ['Km/H(Média)']);

console.log('ok amazon');
