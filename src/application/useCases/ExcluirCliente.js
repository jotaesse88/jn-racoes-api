const { texto } = require('../../domain/entities/validacao');

class ExcluirCliente {
  constructor(clienteRepository) {
    this.clienteRepository = clienteRepository;
  }

  async executar(id) {
    return this.clienteRepository.excluir(texto(id, 'ID do cliente'));
  }
}

module.exports = ExcluirCliente;
