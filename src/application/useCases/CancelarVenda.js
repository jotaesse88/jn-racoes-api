const { StatusVenda } = require('../../domain/entities/Venda');
const ErroRepositorio = require('../../domain/repositories/ErroRepositorio');
const BuscarVenda = require('./BuscarVenda');

class CancelarVenda {
  constructor(vendaRepository) {
    this.vendaRepository = vendaRepository;
    this.buscarVenda = new BuscarVenda(vendaRepository);
  }

  async executar(id) {
    const { venda, itens } = await this.buscarVenda.executar(id);
    if (venda.status === StatusVenda.CANCELADA) {
      throw new ErroRepositorio('CONFLITO_STATUS', 'A venda já foi cancelada.');
    }

    // A transição condicional e as devoluções ocorrem na mesma transação.
    return this.vendaRepository.atualizarStatus(
      venda.id,
      StatusVenda.CANCELADA,
      {
        statusEsperado: StatusVenda.CONCLUIDA,
        ajustesEstoque: itens.map(({ produtoId, quantidade }) => ({
          produtoId,
          variacao: quantidade,
        })),
      },
    );
  }
}

module.exports = CancelarVenda;
