const { randomUUID } = require('node:crypto');
const { texto, inteiro } = require('./validacao');

class ItemVenda {
  constructor({
    id = randomUUID(),
    vendaId,
    produtoId,
    quantidade,
    precoUnitarioCentavos,
  }) {
    this.id = texto(id, 'ID do item');
    this.vendaId = texto(vendaId, 'ID da venda');
    this.produtoId = texto(produtoId, 'ID do produto');
    this.quantidade = inteiro(quantidade, 'Quantidade', 1);
    this.precoUnitarioCentavos = inteiro(
      precoUnitarioCentavos,
      'Preço unitário em centavos',
      1,
    );
    this.subtotalCentavos = inteiro(
      this.quantidade * this.precoUnitarioCentavos,
      'Subtotal do item em centavos',
    );
    Object.freeze(this);
  }
}

module.exports = ItemVenda;
