const SemDesconto = require('../src/domain/strategies/SemDesconto');
const DescontoPercentual = require('../src/domain/strategies/DescontoPercentual');
const DescontoPorQuantidade = require('../src/domain/strategies/DescontoPorQuantidade');
const RegistrarVenda = require('../src/application/useCases/RegistrarVenda');

test.each([
  [new SemDesconto(), 1000, [10], 0],
  [new DescontoPercentual(0), 1000, [10], 0],
  [new DescontoPercentual(100), 1000, [10], 1000],
  [new DescontoPercentual(12.5), 1004, [10], 126],
  [new DescontoPercentual(4.35), 1000, [10], 44],
  [new DescontoPercentual(1e-7), 1000, [10], 0],
  [new DescontoPorQuantidade(), 1010, [4, 5], 0],
  [new DescontoPorQuantidade(), 1010, [4, 6], 51],
  [new DescontoPorQuantidade(), 1010, [4, 7], 51],
])(
  'calcula o desconto de %p no subtotal %i para quantidades %p',
  (estrategia, subtotalCentavos, quantidades, desconto) => {
    const itens = quantidades.map((quantidade) => ({ quantidade }));
    expect(estrategia.calcular({ subtotalCentavos, itens })).toBe(desconto);
  },
);

test.each([-1, 100.01, NaN, Infinity, '5'])(
  'rejeita o percentual inválido %p',
  (percentual) => {
    expect(() => new DescontoPercentual(percentual)).toThrow(RangeError);
  },
);

const pedido = {
  clienteId: 'cliente',
  itens: [{ produtoId: 'produto', quantidade: 2 }],
};

function prepararVenda(estrategiaDesconto) {
  const vendaRepository = {
    registrar: jest.fn(async (venda, itens) => ({ venda, itens })),
  };
  const registrar = new RegistrarVenda({
    clienteRepository: {
      buscarPorId: jest.fn().mockResolvedValue({ id: 'cliente' }),
    },
    produtoRepository: {
      buscarPorId: jest
        .fn()
        .mockResolvedValue({ precoCentavos: 503, quantidadeEmEstoque: 2 }),
    },
    vendaRepository,
    estrategiaDesconto,
  });
  return { registrar, vendaRepository };
}

test('aplica a estratégia injetada sem alterar o preço histórico', async () => {
  const estrategia = new DescontoPercentual(25);
  const calcular = jest.fn((contexto) => estrategia.calcular(contexto));
  const { registrar } = prepararVenda({ calcular });

  const { venda, itens } = await registrar.executar(pedido);

  expect(calcular).toHaveBeenCalledWith({ subtotalCentavos: 1006, itens });
  expect(venda).toMatchObject({
    subtotalCentavos: 1006,
    descontoCentavos: 252,
    totalCentavos: 754,
  });
  expect(itens[0].precoUnitarioCentavos).toBe(503);
});

test.each([-1, 0.5, 1007, undefined])(
  'rejeita desconto calculado inválido %p antes de gravar',
  async (desconto) => {
    const { registrar, vendaRepository } = prepararVenda({
      calcular: jest.fn().mockReturnValue(desconto),
    });

    await expect(registrar.executar(pedido)).rejects.toThrow(RangeError);
    expect(vendaRepository.registrar).not.toHaveBeenCalled();
  },
);
