function normalizarBusca(valor = '') {
  return valor.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function contemTexto(valor, termoNormalizado) {
  return !termoNormalizado || normalizarBusca(valor).includes(termoNormalizado);
}

function digitos(valor = '') {
  return valor.replace(/\D/g, '');
}

module.exports = { normalizarBusca, contemTexto, digitos };
