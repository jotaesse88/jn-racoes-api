const ItemVenda = require('../../domain/entities/ItemVenda');
const { Venda, StatusVenda } = require('../../domain/entities/Venda');
const { texto } = require('../../domain/entities/validacao');
const ErroRepositorio = require('../../domain/repositories/ErroRepositorio');
const { getPrismaClient } = require('../database/prismaClient');
const ajustarEstoque = require('./ajustarEstoque');
const executarEscrita = require('./executarEscrita');

const incluirItens = { itens: { orderBy: { id: 'asc' } } };

function mapearVenda({ itens, ...venda }) {
  return {
    venda: new Venda(venda),
    itens: itens.map((item) => new ItemVenda(item)),
  };
}

async function aplicarAjustes(prisma, ajustes) {
  for (const { produtoId, variacao } of ajustes) {
    await ajustarEstoque(prisma, produtoId, variacao);
  }
}

/** @typedef {import('../../domain/repositories/VendaRepository').VendaRepository} VendaRepository */

/** @implements {VendaRepository} */
class PrismaVendaRepository {
  constructor(prisma = getPrismaClient()) {
    this.prisma = prisma;
  }

  async registrar(venda, itens, ajustesEstoque = []) {
    if (itens.length === 0 || itens.some((item) => item.vendaId !== venda.id)) {
      throw new ErroRepositorio(
        'INTEGRIDADE',
        'Informe itens vinculados à venda.',
      );
    }

    const dadosItens = itens.map(
      ({
        id,
        produtoId,
        quantidade,
        precoUnitarioCentavos,
        subtotalCentavos,
      }) => ({
        id,
        produtoId,
        quantidade,
        precoUnitarioCentavos,
        subtotalCentavos,
      }),
    );

    return executarEscrita(() =>
      this.prisma.$transaction(async (prisma) => {
        const registro = await prisma.venda.create({
          data: { ...venda, itens: { create: dadosItens } },
          include: incluirItens,
        });
        await aplicarAjustes(prisma, ajustesEstoque);
        return mapearVenda(registro);
      }),
    );
  }

  async listar({ status, clienteId, dataInicio, dataFim } = {}) {
    // O início do dia inclui timestamps SQLite legados separados por espaço.
    const antesDoInicio = dataInicio && new Date(dataInicio.getTime() - 1);
    const registros = await this.prisma.venda.findMany({
      where: {
        status,
        clienteId,
        dataVenda: { gt: antesDoInicio, lte: dataFim },
      },
      orderBy: [{ dataVenda: 'desc' }, { id: 'asc' }],
      include: incluirItens,
    });
    return registros.map(mapearVenda);
  }

  async buscarPorId(id) {
    const registro = await this.prisma.venda.findUnique({
      where: { id },
      include: incluirItens,
    });
    return registro ? mapearVenda(registro) : null;
  }

  async consultarPorCliente(clienteId, filtros) {
    return this.listar({
      ...filtros,
      clienteId: texto(clienteId, 'ID do cliente'),
    });
  }

  async atualizarStatus(
    id,
    status,
    { statusEsperado, ajustesEstoque = [] } = {},
  ) {
    const vendaId = texto(id, 'ID da venda');
    const statusValidos = Object.values(StatusVenda);
    if (
      !statusValidos.includes(status) ||
      (statusEsperado !== undefined && !statusValidos.includes(statusEsperado))
    ) {
      throw new TypeError('Status da venda inválido.');
    }
    if (
      ajustesEstoque.length > 0 &&
      (statusEsperado === undefined || statusEsperado === status)
    ) {
      throw new ErroRepositorio(
        'CONFLITO_STATUS',
        'Um ajuste exige uma mudança a partir de um status anterior explícito.',
      );
    }

    return executarEscrita(() =>
      this.prisma.$transaction(async (prisma) => {
        const resultado = await prisma.venda.updateMany({
          where: { id: vendaId, status: statusEsperado },
          data: { status },
        });
        if (resultado.count === 0) {
          const venda = await prisma.venda.findUnique({
            where: { id: vendaId },
            select: { id: true },
          });
          if (!venda)
            throw new ErroRepositorio(
              'NAO_ENCONTRADO',
              'Venda não encontrada.',
            );
          throw new ErroRepositorio(
            'CONFLITO_STATUS',
            'O status atual difere do status esperado.',
          );
        }

        await aplicarAjustes(prisma, ajustesEstoque);
        const registro = await prisma.venda.findUniqueOrThrow({
          where: { id: vendaId },
          include: incluirItens,
        });
        return mapearVenda(registro);
      }),
    );
  }
}

module.exports = PrismaVendaRepository;
