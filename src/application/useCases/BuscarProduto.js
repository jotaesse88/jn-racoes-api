const { texto } = require('../../domain/entities/validacao');
const ErroRepositorio = require('../../domain/repositories/ErroRepositorio');

class BuscarProduto {
  constructor(produtoRepository) {
    this.produtoRepository = produtoRepository;
  }

  async executar(id) {
    const registro = await this.produtoRepository.buscarPorId(
      texto(id, 'ID do produto'),
    );
    if (!registro) {
      throw new ErroRepositorio('NAO_ENCONTRADO', 'Produto não encontrado.');
    }
    return registro;
  }
}

module.exports = BuscarProduto;
