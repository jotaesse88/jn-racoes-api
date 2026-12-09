const { texto } = require('../../domain/entities/validacao');

class ExcluirProduto {
  constructor(produtoRepository) {
    this.produtoRepository = produtoRepository;
  }

  async executar(id) {
    return this.produtoRepository.excluir(texto(id, 'ID do produto'));
  }
}

module.exports = ExcluirProduto;
