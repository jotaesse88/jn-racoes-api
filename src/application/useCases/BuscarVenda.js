const { texto } = require('../../domain/entities/validacao');
const ErroRepositorio = require('../../domain/repositories/ErroRepositorio');

class BuscarVenda {
  constructor(vendaRepository) {
    this.vendaRepository = vendaRepository;
  }

  async executar(id) {
    const registro = await this.vendaRepository.buscarPorId(
      texto(id, 'ID da venda'),
    );
    if (!registro) {
      throw new ErroRepositorio('NAO_ENCONTRADO', 'Venda não encontrada.');
    }
    return registro;
  }
}

module.exports = BuscarVenda;
