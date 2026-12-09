const RegistrarVenda = require('../src/application/useCases/RegistrarVenda');
const ItemVenda = require('../src/domain/entities/ItemVenda');
const { Venda, StatusVenda } = require('../src/domain/entities/Venda');
const ErroRepositorio = require('../src/domain/repositories/ErroRepositorio');

const clienteId = 'cliente-1';
const produtos = new Map([
  ['racao', { precoCentavos: 509, quantidadeEmEstoque: 2 }],
  ['petisco', { precoCentavos: 213, quantidadeEmEstoque: 5 }],
]);
const pedido = {
  clienteId,
  itens: [
    { produtoId: 'racao', quantidade: 2 },
    { produtoId: 'petisco', quantidade: 3 },
  ],
};

let clienteRepository;
let produtoRepository;
let vendaRepository;
let registrarVenda;

beforeEach(() => {
  clienteRepository = {
    buscarPorId: jest.fn().mockResolvedValue({ id: clienteId }),
  };
  produtoRepository = {
    buscarPorId: jest.fn(async (id) => produtos.get(id) ?? null),
  };
  vendaRepository = {
    registrar: jest.fn(async (venda, itens) => ({ venda, itens })),
  };
  registrarVenda = new RegistrarVenda({
    clienteRepository,
    produtoRepository,
    vendaRepository,
  });
});

test('registra os preços vigentes, o total em centavos e as baixas na mesma operação', async () => {
  const resultado = await registrarVenda.executar(pedido);
  const { venda, itens } = resultado;

  expect(venda).toBeInstanceOf(Venda);
  expect(venda).toMatchObject({
    clienteId,
    status: StatusVenda.CONCLUIDA,
    subtotalCentavos: 1657,
    descontoCentavos: 0,
    totalCentavos: 1657,
  });
  expect(itens).toHaveLength(2);
  expect(itens[0]).toBeInstanceOf(ItemVenda);
  expect(itens[1]).toBeInstanceOf(ItemVenda);
  expect(itens).toMatchObject([
    {
      vendaId: venda.id,
      produtoId: 'racao',
      quantidade: 2,
      precoUnitarioCentavos: 509,
      subtotalCentavos: 1018,
    },
    {
      vendaId: venda.id,
      produtoId: 'petisco',
      quantidade: 3,
      precoUnitarioCentavos: 213,
      subtotalCentavos: 639,
    },
  ]);
  expect(clienteRepository.buscarPorId).toHaveBeenCalledWith(clienteId);
  expect(produtoRepository.buscarPorId.mock.calls).toEqual([
    ['racao'],
    ['petisco'],
  ]);
  expect(vendaRepository.registrar).toHaveBeenCalledTimes(1);
  expect(vendaRepository.registrar).toHaveBeenCalledWith(venda, itens, [
    { produtoId: 'racao', variacao: -2 },
    { produtoId: 'petisco', variacao: -3 },
  ]);
  await expect(vendaRepository.registrar.mock.results[0].value).resolves.toBe(
    resultado,
  );
});

test('rejeita cliente inexistente antes de consultar produtos', async () => {
  clienteRepository.buscarPorId.mockResolvedValue(null);

  await expect(registrarVenda.executar(pedido)).rejects.toMatchObject({
    codigo: 'NAO_ENCONTRADO',
    message: 'Cliente não encontrado.',
  });
  expect(produtoRepository.buscarPorId).not.toHaveBeenCalled();
  expect(vendaRepository.registrar).not.toHaveBeenCalled();
});

test.each([
  [
    'produto inexistente',
    { produtoId: 'ausente', quantidade: 1 },
    'NAO_ENCONTRADO',
  ],
  [
    'estoque insuficiente',
    { produtoId: 'petisco', quantidade: 6 },
    'ESTOQUE_INSUFICIENTE',
  ],
])(
  'não grava a venda se um item posterior tem %s',
  async (_cenario, item, codigo) => {
    await expect(
      registrarVenda.executar({ clienteId, itens: [pedido.itens[0], item] }),
    ).rejects.toMatchObject({ codigo });
    expect(vendaRepository.registrar).not.toHaveBeenCalled();
  },
);

test.each([0, -1, 1.5, '2'])(
  'rejeita a quantidade inválida %p',
  async (quantidade) => {
    await expect(
      registrarVenda.executar({
        clienteId,
        itens: [{ produtoId: 'racao', quantidade }],
      }),
    ).rejects.toThrow(/Quantidade/);
    expect(vendaRepository.registrar).not.toHaveBeenCalled();
  },
);

test.each([{}, { itens: [] }])(
  'rejeita venda sem itens (%p)',
  async (dados) => {
    await expect(
      registrarVenda.executar({ clienteId, ...dados }),
    ).rejects.toThrow(/pelo menos um item/);
    expect(vendaRepository.registrar).not.toHaveBeenCalled();
  },
);

test('rejeita produtos duplicados mesmo com espaços no ID', async () => {
  const itens = [pedido.itens[0], { produtoId: ' racao ', quantidade: 1 }];

  await expect(registrarVenda.executar({ clienteId, itens })).rejects.toThrow(
    /já está presente/,
  );
  expect(vendaRepository.registrar).not.toHaveBeenCalled();
});

test('propaga a falha de estoque detectada na gravação atômica', async () => {
  const erro = new ErroRepositorio(
    'ESTOQUE_INSUFICIENTE',
    'Estoque insuficiente para a baixa.',
  );
  vendaRepository.registrar.mockRejectedValue(erro);

  await expect(registrarVenda.executar(pedido)).rejects.toBe(erro);
  expect(vendaRepository.registrar).toHaveBeenCalledTimes(1);
});
