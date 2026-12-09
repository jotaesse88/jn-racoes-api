const Produto = require('../../domain/entities/Produto');

class CadastrarProduto {
  constructor(produtoRepository) {
    this.produtoRepository = produtoRepository;
  }

  async executar({
    nome,
    descricao,
    categoria,
    precoCentavos,
    quantidadeEmEstoque,
  }) {
    const produto = new Produto({
      nome,
      descricao,
      categoria,
      precoCentavos,
      quantidadeEmEstoque,
    });
    return this.produtoRepository.criar(produto);
  }
}

module.exports = CadastrarProduto;
