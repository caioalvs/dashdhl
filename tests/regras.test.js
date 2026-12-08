// Regras de ETA/ETD (ops/regras.js). Rodar: node tests/regras.test.js
const assert = require('assert');
require('../ops/util.js');
const { classificarEta, classificarEtd } = require('../ops/regras.js');

const etd = km => { const d = { kmMedio: km }; classificarEtd(d); return d; };
assert.strictEqual(etd(46).risco, 'verde');    assert.strictEqual(etd(46).riscoTexto, 'No prazo');
assert.strictEqual(etd(47).risco, 'amarelo');  assert.strictEqual(etd(47).riscoTexto, 'Risco');
assert.strictEqual(etd(55).risco, 'amarelo');
assert.strictEqual(etd(56).risco, 'vermelho'); assert.strictEqual(etd(56).riscoTexto, 'Possível atraso');
assert.strictEqual(etd(-3).risco, 'vermelho'); assert.strictEqual(etd(-3).kmNegativo, true);
assert.strictEqual(etd(null).risco, 'cinza');  assert.strictEqual(etd(null).riscoTexto, 'Sem dado');

const eta = (real, extra = {}) => {
  const d = Object.assign({ horarioMax: '2026-12-08T10:00', horarioReal: real, segundaBipagem: '', segundaBipagemReal: '' }, extra);
  classificarEta(d); return d;
};
assert.strictEqual(eta('2026-12-08T09:59').classificacao, 'verde');
assert.strictEqual(eta('2026-12-08T09:59').classificacaoTexto, 'No prazo');
assert.strictEqual(eta('2026-12-08T10:00').classificacao, 'vermelho');
assert.strictEqual(eta('2026-12-08T10:00').atrasoMin, 0);
assert.strictEqual(eta('2026-12-08T10:31').atrasoMin, 31);
assert.strictEqual(eta(null).classificacao, 'cinza');
assert.strictEqual(eta(null).classificacaoTexto, 'Aguardando chegada');
const dois = eta('2026-12-08T09:00', { segundaBipagem: '08/12/2026 11:00', segundaBipagemReal: 'NÃO' });
assert.strictEqual(dois.classificacao, 'cinza');
assert.strictEqual(dois.classificacaoTexto, 'Aguardando 2ª coleta');

console.log('ok regras');
