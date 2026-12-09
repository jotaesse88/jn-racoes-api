const { randomUUID } = require('node:crypto');
const { texto, inteiro, data } = require('./validacao');

class Produto {
  constructor({
    id = randomUUID(),
    codigo,
    nome,
    descricao,
    categoria,
    precoCentavos,
    quantidadeEmEstoque = 0,
    criadoEm = new Date(),
    atualizadoEm = criadoEm,
  }) {
    this.id = texto(id, 'ID do produto');
    if (codigo !== undefined)
      this.codigo = inteiro(codigo, 'Código do produto', 1);
    this.nome = texto(nome, 'Nome');
    this.descricao = texto(descricao, 'Descrição');
    this.categoria = texto(categoria, 'Categoria');
    this.precoCentavos = inteiro(precoCentavos, 'Preço em centavos', 1);
    this.quantidadeEmEstoque = inteiro(
      quantidadeEmEstoque,
      'Quantidade em estoque',
    );
    this.criadoEm = data(criadoEm, 'Data de criação');
    this.atualizadoEm = data(atualizadoEm, 'Data de atualização');
    Object.freeze(this);
  }
}

module.exports = Produto;
