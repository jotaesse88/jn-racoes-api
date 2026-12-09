class VendaController {
  constructor(casosDeUso) {
    this.casosDeUso = casosDeUso;
  }

  listar = async (_req, res) => {
    res
      .status(200)
      .json(await this.casosDeUso.listar.executar(res.locals.entrada.query));
  };

  buscar = async (_req, res) => {
    const { id } = res.locals.entrada.params;
    res.status(200).json(await this.casosDeUso.buscar.executar(id));
  };

  registrar = async (_req, res) => {
    const { desconto, ...pedido } = res.locals.entrada.body;
    const casoDeUso = this.casosDeUso.criarRegistro(desconto);
    const registro = await casoDeUso.executar(pedido);
    res.location(`/api/vendas/${registro.venda.id}`).status(201).json(registro);
  };

  cancelar = async (_req, res) => {
    const { id } = res.locals.entrada.params;
    res.status(200).json(await this.casosDeUso.cancelar.executar(id));
  };

  consultarPorCliente = async (_req, res) => {
    const {
      params: { id },
      query,
    } = res.locals.entrada;
    res
      .status(200)
      .json(await this.casosDeUso.consultarPorCliente.executar(id, query));
  };
}

module.exports = VendaController;
