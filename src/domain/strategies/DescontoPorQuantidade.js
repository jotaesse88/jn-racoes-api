const DescontoPercentual = require('./DescontoPercentual');

const desconto = new DescontoPercentual(5);

class DescontoPorQuantidade {
  calcular(contexto) {
    const unidades = contexto.itens.reduce(
      (total, item) => total + item.quantidade,
      0,
    );
    return unidades >= 10 ? desconto.calcular(contexto) : 0;
  }
}

module.exports = DescontoPorQuantidade;
