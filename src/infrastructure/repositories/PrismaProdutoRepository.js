const Produto = require('../../domain/entities/Produto');
const { getPrismaClient } = require('../database/prismaClient');
const ajustarEstoque = require('./ajustarEstoque');
const executarEscrita = require('./executarEscrita');
const { normalizarBusca, contemTexto } = require('./pesquisa');

const LIMITE_ESTOQUE_BAIXO = 5;

/** @typedef {import('../../domain/repositories/ProdutoRepository').ProdutoRepository} ProdutoRepository */

/** @implements {ProdutoRepository} */
class PrismaProdutoRepository {
  constructor(prisma = getPrismaClient()) {
    this.prisma = prisma;
  }

  async criar(produto) {
    const registro = await executarEscrita(() =>
      this.prisma.$transaction(async (prisma) => {
        const { ultimoCodigo } = await prisma.sequenciaProduto.update({
          where: { id: 1 },
          data: { ultimoCodigo: { increment: 1 } },
        });
        return prisma.produto.create({
          data: { ...produto, codigo: ultimoCodigo },
        });
      }),
    );
    return new Produto(registro);
  }

  async listar({ nome, codigo, categoria, estoqueBaixo } = {}) {
    const registros = await this.prisma.produto.findMany({
      where: {
        codigo,
        quantidadeEmEstoque:
          estoqueBaixo === undefined
            ? undefined
            : {
                [estoqueBaixo ? 'lte' : 'gt']: LIMITE_ESTOQUE_BAIXO,
              },
      },
      orderBy: { id: 'asc' },
    });
    const nomeBusca = normalizarBusca(nome);
    const categoriaBusca = normalizarBusca(categoria);
    return registros
      .filter(
        (registro) =>
          contemTexto(registro.nome, nomeBusca) &&
          (!categoriaBusca ||
            normalizarBusca(registro.categoria) === categoriaBusca),
      )
      .map((registro) => new Produto(registro));
  }

  async buscarPorId(id) {
    const registro = await this.prisma.produto.findUnique({ where: { id } });
    return registro ? new Produto(registro) : null;
  }

  async atualizar({ id, nome, descricao, categoria, precoCentavos }) {
    const registro = await executarEscrita(() =>
      this.prisma.produto.update({
        where: { id },
        data: { nome, descricao, categoria, precoCentavos },
      }),
    );
    return new Produto(registro);
  }

  async excluir(id) {
    await executarEscrita(() => this.prisma.produto.delete({ where: { id } }));
  }

  async consultarEstoque(id) {
    const produto = await this.prisma.produto.findUnique({
      where: { id },
      select: { quantidadeEmEstoque: true },
    });
    return produto?.quantidadeEmEstoque ?? null;
  }

  atualizarEstoque(id, variacao) {
    return executarEscrita(() => ajustarEstoque(this.prisma, id, variacao));
  }
}

module.exports = PrismaProdutoRepository;
