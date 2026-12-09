const Produto = require('../../domain/entities/Produto');
const { getPrismaClient } = require('../database/prismaClient');
const ajustarEstoque = require('./ajustarEstoque');
const executarEscrita = require('./executarEscrita');

/** @typedef {import('../../domain/repositories/ProdutoRepository').ProdutoRepository} ProdutoRepository */

/** @implements {ProdutoRepository} */
class PrismaProdutoRepository {
  constructor(prisma = getPrismaClient()) {
    this.prisma = prisma;
  }

  async criar(produto) {
    const registro = await executarEscrita(() =>
      this.prisma.produto.create({ data: { ...produto } }),
    );
    return new Produto(registro);
  }

  async listar() {
    const registros = await this.prisma.produto.findMany({
      orderBy: { id: 'asc' },
    });
    return registros.map((registro) => new Produto(registro));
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
