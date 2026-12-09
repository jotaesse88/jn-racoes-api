const { randomUUID } = require('node:crypto');
const ItemVenda = require('../../domain/entities/ItemVenda');
const { Venda } = require('../../domain/entities/Venda');
const {
  inteiro,
  texto,
  ErroValidacao,
} = require('../../domain/entities/validacao');
const ErroRepositorio = require('../../domain/repositories/ErroRepositorio');

function validarItens(itens) {
  if (!Array.isArray(itens) || itens.length === 0) {
    throw new ErroValidacao('A venda deve ter pelo menos um item.');
  }

  const quantidades = new Map();
  for (const item of itens) {
    const produtoId = texto(item.produtoId, 'ID do produto');
    const quantidade = inteiro(item.quantidade, 'Quantidade', 1);
    if (quantidades.has(produtoId)) {
      throw new ErroValidacao('O produto já está presente na venda.');
    }
    quantidades.set(produtoId, quantidade);
  }
  return quantidades;
}

class RegistrarVenda {
  /** @param {{clienteRepository: Pick<import('../../domain/repositories/ClienteRepository').ClienteRepository, 'buscarPorId'>, produtoRepository: Pick<import('../../domain/repositories/ProdutoRepository').ProdutoRepository, 'buscarPorId'>, vendaRepository: Pick<import('../../domain/repositories/VendaRepository').VendaRepository, 'registrar'>, estrategiaDesconto?: import('../../domain/strategies/EstrategiaDesconto').EstrategiaDesconto}} dependencias */
  constructor({
    clienteRepository,
    produtoRepository,
    vendaRepository,
    estrategiaDesconto,
  }) {
    this.clienteRepository = clienteRepository;
    this.produtoRepository = produtoRepository;
    this.vendaRepository = vendaRepository;
    this.estrategiaDesconto = estrategiaDesconto;
  }

  async executar({ clienteId, itens }) {
    const idCliente = texto(clienteId, 'ID do cliente');
    const quantidades = validarItens(itens);

    const cliente = await this.clienteRepository.buscarPorId(idCliente);
    if (!cliente) {
      throw new ErroRepositorio('NAO_ENCONTRADO', 'Cliente não encontrado.');
    }

    const vendaId = randomUUID();
    const itensVenda = [];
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
    }

    const subtotalCentavos = inteiro(
      itensVenda.reduce(
        (subtotal, item) => subtotal + item.subtotalCentavos,
        0,
      ),
      'Subtotal em centavos',
    );
    // Strategy: o algoritmo é fornecido pelo chamador e recebe somente dados da venda.
    const descontoCentavos =
      this.estrategiaDesconto === undefined
        ? 0
        : inteiro(
            this.estrategiaDesconto.calcular({
              subtotalCentavos,
              itens: Object.freeze([...itensVenda]),
            }),
            'Desconto em centavos',
          );
    const venda = new Venda({
      id: vendaId,
      clienteId: idCliente,
      subtotalCentavos,
      descontoCentavos,
    });
    const ajustesEstoque = itensVenda.map(({ produtoId, quantidade }) => ({
      produtoId,
      variacao: -quantidade,
    }));
    return this.vendaRepository.registrar(venda, itensVenda, ajustesEstoque);
  }
}

module.exports = RegistrarVenda;
