class ProdutoController {
  constructor(casosDeUso) {
    this.casosDeUso = casosDeUso;
  }

  listar = async (_req, res) => {
    res.status(200).json(await this.casosDeUso.listar.executar());
  };

  buscar = async (_req, res) => {
    const { id } = res.locals.entrada.params;
    res.status(200).json(await this.casosDeUso.buscar.executar(id));
  };

  cadastrar = async (_req, res) => {
    const produto = await this.casosDeUso.cadastrar.executar(
      res.locals.entrada.body,
    );
    res.location(`/api/produtos/${produto.id}`).status(201).json(produto);
  };

  atualizar = async (_req, res) => {
    const {
      params: { id },
      body,
    } = res.locals.entrada;
    res.status(200).json(await this.casosDeUso.atualizar.executar(id, body));
  };

  excluir = async (_req, res) => {
    const { id } = res.locals.entrada.params;
    await this.casosDeUso.excluir.executar(id);
    res.status(204).end();
  };
}

module.exports = ProdutoController;
