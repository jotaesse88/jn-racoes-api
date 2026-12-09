const Cliente = require('../../domain/entities/Cliente');
const { texto } = require('../../domain/entities/validacao');
const { getPrismaClient } = require('../database/prismaClient');
const executarEscrita = require('./executarEscrita');
const { normalizarBusca, contemTexto, digitos } = require('./pesquisa');

/** @typedef {import('../../domain/repositories/ClienteRepository').ClienteRepository} ClienteRepository */

/** @implements {ClienteRepository} */
class PrismaClienteRepository {
  constructor(prisma = getPrismaClient()) {
    this.prisma = prisma;
  }

  async criar(cliente) {
    const registro = await executarEscrita(() =>
      this.prisma.cliente.create({ data: { ...cliente } }),
    );
    return new Cliente(registro);
  }

  async listar({ nome, telefone, email } = {}) {
    const registros = await this.prisma.cliente.findMany({
      orderBy: { id: 'asc' },
    });
    const nomeBusca = normalizarBusca(nome);
    const telefoneBusca = digitos(telefone);
    const emailBusca = normalizarBusca(email);
    return registros
      .filter(
        (registro) =>
          contemTexto(registro.nome, nomeBusca) &&
          (!telefoneBusca ||
            digitos(registro.telefone).includes(telefoneBusca)) &&
          contemTexto(registro.email, emailBusca),
      )
      .map((registro) => new Cliente(registro));
  }

  async buscarPorId(id) {
    const registro = await this.prisma.cliente.findUnique({ where: { id } });
    return registro ? new Cliente(registro) : null;
  }

  async buscarPorEmail(email) {
    const registro = await this.prisma.cliente.findUnique({
      where: { email: texto(email, 'E-mail').toLowerCase() },
    });
    return registro ? new Cliente(registro) : null;
  }

  async atualizar({ id, nome, telefone, email, endereco }) {
    const registro = await executarEscrita(() =>
      this.prisma.cliente.update({
        where: { id },
        data: { nome, telefone, email, endereco },
      }),
    );
    return new Cliente(registro);
  }

  async excluir(id) {
    await executarEscrita(() => this.prisma.cliente.delete({ where: { id } }));
  }
}

module.exports = PrismaClienteRepository;
