const { randomUUID } = require('node:crypto');
const ItemVenda = require('../../domain/entities/ItemVenda');
const { Venda } = require('../../domain/entities/Venda');
const { inteiro, texto } = require('../../domain/entities/validacao');
const ErroRepositorio = require('../../domain/repositories/ErroRepositorio');

class RegistrarVenda {
  constructor({ clienteRepository, produtoRepository, vendaRepository }) {
    this.clienteRepository = clienteRepository;
    this.produtoRepository = produtoRepository;
    this.vendaRepository = vendaRepository;
  }

  async executar({ clienteId, itens }) {
    const idCliente = texto(clienteId, 'ID do cliente');
    if (!Array.isArray(itens) || itens.length === 0) {
      throw new RangeError('A venda deve ter pelo menos um item.');
    }

    const quantidades = new Map();
    for (const item of itens) {
      const produtoId = texto(item.produtoId, 'ID do produto');
      const quantidade = inteiro(item.quantidade, 'Quantidade', 1);
      if (quantidades.has(produtoId)) {
        throw new RangeError('O produto já está presente na venda.');
      }
      quantidades.set(produtoId, quantidade);
    }

    const cliente = await this.clienteRepository.buscarPorId(idCliente);
    if (!cliente) {
      throw new ErroRepositorio('NAO_ENCONTRADO', 'Cliente não encontrado.');
    }

    const vendaId = randomUUID();
    const itensVenda = [];
    const ajustesEstoque = [];
    for (const [produtoId, quantidade] of quantidades) {
      const produto = await this.produtoRepository.buscarPorId(produtoId);
      if (!produto) {
        throw new ErroRepositorio('NAO_ENCONTRADO', 'Produto não encontrado.');
      }
      if (quantidade > produto.quantidadeEmEstoque) {
        throw new ErroRepositorio(
          'ESTOQUE_INSUFICIENTE',
          'Estoque insuficiente para a baixa.',
        );
      }

      itensVenda.push(
        new ItemVenda({
          vendaId,
          produtoId,
          quantidade,
          precoUnitarioCentavos: produto.precoCentavos,
        }),
      );
      ajustesEstoque.push({ produtoId, variacao: -quantidade });
    }

    const subtotalCentavos = itensVenda.reduce(
      (subtotal, item) => subtotal + item.subtotalCentavos,
      0,
    );
    const venda = new Venda({
      id: vendaId,
      clienteId: idCliente,
      subtotalCentavos,
    });
    return this.vendaRepository.registrar(venda, itensVenda, ajustesEstoque);
  }
}

module.exports = RegistrarVenda;
