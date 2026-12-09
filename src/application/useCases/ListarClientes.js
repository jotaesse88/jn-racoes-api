class ListarClientes {
  constructor(clienteRepository) {
    this.clienteRepository = clienteRepository;
  }

  executar(filtros = {}) {
    return this.clienteRepository.listar(filtros);
  }
}

module.exports = ListarClientes;
