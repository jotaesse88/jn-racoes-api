class ListarVendas {
  constructor(vendaRepository) {
    this.vendaRepository = vendaRepository;
  }

  executar(filtros = {}) {
    return this.vendaRepository.listar(filtros);
  }
}

module.exports = ListarVendas;
