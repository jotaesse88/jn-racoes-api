const { texto } = require('../../domain/entities/validacao');
const ErroRepositorio = require('../../domain/repositories/ErroRepositorio');

class BuscarCliente {
  constructor(clienteRepository) {
    this.clienteRepository = clienteRepository;
  }

  async executar(id) {
    const registro = await this.clienteRepository.buscarPorId(
      texto(id, 'ID do cliente'),
    );
    if (!registro) {
      throw new ErroRepositorio('NAO_ENCONTRADO', 'Cliente não encontrado.');
    }
    return registro;
  }
}

module.exports = BuscarCliente;
