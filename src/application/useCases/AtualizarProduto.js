const Produto = require('../../domain/entities/Produto');
const BuscarProduto = require('./BuscarProduto');

class AtualizarProduto {
  constructor(produtoRepository) {
    this.produtoRepository = produtoRepository;
    this.buscarProduto = new BuscarProduto(produtoRepository);
  }

  async executar(id, dados) {
    if (Object.hasOwn(dados, 'quantidadeEmEstoque')) {
      throw new TypeError(
        'A atualização cadastral não altera a quantidade em estoque.',
      );
    }

    const atual = await this.buscarProduto.executar(id);
    const {
      nome = atual.nome,
      descricao = atual.descricao,
      categoria = atual.categoria,
      precoCentavos = atual.precoCentavos,
    } = dados;
    const produto = new Produto({
      ...atual,
      nome,
      descricao,
      categoria,
      precoCentavos,
    });
    return this.produtoRepository.atualizar(produto);
  }
}

module.exports = AtualizarProduto;
