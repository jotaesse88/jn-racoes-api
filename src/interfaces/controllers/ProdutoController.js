function apresentarProduto(produto) {
  return { ...produto, codigo: String(produto.codigo).padStart(3, '0') };
}

class ProdutoController {
  constructor(casosDeUso) {
    this.casosDeUso = casosDeUso;
  }

  listar = async (_req, res) => {
    const produtos = await this.casosDeUso.listar.executar(
      res.locals.entrada.query,
    );
    res.status(200).json(produtos.map(apresentarProduto));
  };

  buscar = async (_req, res) => {
    const { id } = res.locals.entrada.params;
    const produto = await this.casosDeUso.buscar.executar(id);
    res.status(200).json(apresentarProduto(produto));
  };

  cadastrar = async (_req, res) => {
    const produto = await this.casosDeUso.cadastrar.executar(
      res.locals.entrada.body,
    );
    res
      .location(`/api/produtos/${produto.id}`)
      .status(201)
      .json(apresentarProduto(produto));
  };

  atualizar = async (_req, res) => {
    const {
      params: { id },
      body,
    } = res.locals.entrada;
    const produto = await this.casosDeUso.atualizar.executar(id, body);
    res.status(200).json(apresentarProduto(produto));
  };

  excluir = async (_req, res) => {
    const { id } = res.locals.entrada.params;
    await this.casosDeUso.excluir.executar(id);
    res.status(204).end();
  };
}

module.exports = ProdutoController;
