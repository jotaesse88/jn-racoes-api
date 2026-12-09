const { texto } = require('../../domain/entities/validacao');

class ConsultarVendasPorCliente {
  constructor(vendaRepository) {
    this.vendaRepository = vendaRepository;
  }

  async executar(clienteId) {
    return this.vendaRepository.consultarPorCliente(
      texto(clienteId, 'ID do cliente'),
    );
  }
}

module.exports = ConsultarVendasPorCliente;
