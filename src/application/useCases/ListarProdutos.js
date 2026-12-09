class ListarProdutos {
  constructor(produtoRepository) {
    this.produtoRepository = produtoRepository;
  }

  executar() {
    return this.produtoRepository.listar();
  }
}

module.exports = ListarProdutos;
