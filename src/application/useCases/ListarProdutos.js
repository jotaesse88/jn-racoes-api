class ListarProdutos {
  constructor(produtoRepository) {
    this.produtoRepository = produtoRepository;
  }

  executar(filtros = {}) {
    return this.produtoRepository.listar(filtros);
  }
}

module.exports = ListarProdutos;
