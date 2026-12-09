const { randomUUID } = require('node:crypto');
const { texto, inteiro, data } = require('./validacao');

const StatusVenda = Object.freeze({
  CONCLUIDA: 'CONCLUIDA',
  CANCELADA: 'CANCELADA',
});

class Venda {
  constructor({
    id = randomUUID(),
    clienteId,
    subtotalCentavos,
    descontoCentavos = 0,
    status = StatusVenda.CONCLUIDA,
    dataVenda = new Date(),
  }) {
    this.id = texto(id, 'ID da venda');
    this.clienteId = texto(clienteId, 'ID do cliente');
    this.subtotalCentavos = inteiro(subtotalCentavos, 'Subtotal em centavos');
    this.descontoCentavos = inteiro(descontoCentavos, 'Desconto em centavos');

    if (this.descontoCentavos > this.subtotalCentavos) {
      throw new RangeError('O desconto excede o subtotal da venda.');
    }
    if (!Object.values(StatusVenda).includes(status)) {
      throw new TypeError('Status da venda inválido.');
    }

    this.totalCentavos = this.subtotalCentavos - this.descontoCentavos;
    this.status = status;
    this.dataVenda = data(dataVenda, 'Data da venda');
    Object.freeze(this);
  }
}

module.exports = { Venda, StatusVenda };
