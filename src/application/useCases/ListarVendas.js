class ListarVendas {
  constructor(vendaRepository) {
    this.vendaRepository = vendaRepository;
  }

  executar() {
    return this.vendaRepository.listar();
  }
}

module.exports = ListarVendas;
