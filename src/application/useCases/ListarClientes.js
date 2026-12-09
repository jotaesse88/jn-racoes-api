class ListarClientes {
  constructor(clienteRepository) {
    this.clienteRepository = clienteRepository;
  }

  executar() {
    return this.clienteRepository.listar();
  }
}

module.exports = ListarClientes;
