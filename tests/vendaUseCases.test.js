const ListarVendas = require('../src/application/useCases/ListarVendas');
const BuscarVenda = require('../src/application/useCases/BuscarVenda');
const ConsultarVendasPorCliente = require('../src/application/useCases/ConsultarVendasPorCliente');
const CancelarVenda = require('../src/application/useCases/CancelarVenda');
const { Venda, StatusVenda } = require('../src/domain/entities/Venda');
const ItemVenda = require('../src/domain/entities/ItemVenda');
const ErroRepositorio = require('../src/domain/repositories/ErroRepositorio');

const venda = new Venda({
  id: 'venda',
  clienteId: 'cliente',
  subtotalCentavos: 1515,
  descontoCentavos: 15,
});
const itens = [
  new ItemVenda({
    vendaId: venda.id,
    produtoId: 'racao',
    quantidade: 2,
    precoUnitarioCentavos: 505,
  }),
  new ItemVenda({
    vendaId: venda.id,
    produtoId: 'petisco',
    quantidade: 1,
    precoUnitarioCentavos: 505,
  }),
];
const registro = { venda, itens };
const cancelada = {
  venda: new Venda({ ...venda, status: StatusVenda.CANCELADA }),
  itens,
};
const opcoes = {
  statusEsperado: StatusVenda.CONCLUIDA,
  ajustesEstoque: [
    { produtoId: 'racao', variacao: 2 },
    { produtoId: 'petisco', variacao: 1 },
  ],
};

let repository;

beforeEach(() => {
  repository = {
    listar: jest.fn().mockResolvedValue([registro]),
    buscarPorId: jest.fn().mockResolvedValue(registro),
    consultarPorCliente: jest.fn().mockResolvedValue([registro]),
    atualizarStatus: jest.fn().mockResolvedValue(cancelada),
  };
});

test('lista vendas e busca uma venda pelo ID normalizado', async () => {
  await expect(new ListarVendas(repository).executar()).resolves.toEqual([
    registro,
  ]);
  expect(repository.listar).toHaveBeenCalledWith({});
  await expect(new BuscarVenda(repository).executar(' venda ')).resolves.toBe(
    registro,
  );
  expect(repository.buscarPorId).toHaveBeenCalledWith('venda');
});

test('consulta por cliente e retorna uma lista vazia quando não há histórico', async () => {
  const consultar = new ConsultarVendasPorCliente(repository);
  await expect(consultar.executar(' cliente ')).resolves.toEqual([registro]);
  expect(repository.consultarPorCliente).toHaveBeenCalledWith('cliente', {});
  repository.consultarPorCliente.mockResolvedValue([]);
  await expect(consultar.executar('sem-vendas')).resolves.toEqual([]);
});

test('rejeita busca e cancelamento de venda inexistente', async () => {
  repository.buscarPorId.mockResolvedValue(null);
  await expect(
    new BuscarVenda(repository).executar('ausente'),
  ).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
  await expect(
    new CancelarVenda(repository).executar('ausente'),
  ).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
  expect(repository.atualizarStatus).not.toHaveBeenCalled();
});

test('cancela em uma chamada condicional e devolve as quantidades dos itens', async () => {
  const resultado = await new CancelarVenda(repository).executar(' venda ');
  expect(repository.buscarPorId).toHaveBeenCalledWith('venda');
  expect(repository.atualizarStatus).toHaveBeenCalledTimes(1);
  expect(repository.atualizarStatus).toHaveBeenCalledWith(
    'venda',
    StatusVenda.CANCELADA,
    opcoes,
  );
  expect(resultado.venda).toEqual({ ...venda, status: StatusVenda.CANCELADA });
  expect(resultado.itens).toEqual(itens);
});

test('recusa cancelar uma venda que já está cancelada', async () => {
  repository.buscarPorId.mockResolvedValue(cancelada);
  await expect(
    new CancelarVenda(repository).executar(venda.id),
  ).rejects.toMatchObject({ codigo: 'CONFLITO_STATUS' });
  expect(repository.atualizarStatus).not.toHaveBeenCalled();
});

test('propaga conflito de status entre duas solicitações com a mesma leitura', async () => {
  const conflito = new ErroRepositorio('CONFLITO_STATUS', 'O status mudou.');
  repository.atualizarStatus
    .mockResolvedValueOnce(cancelada)
    .mockRejectedValueOnce(conflito);
  const cancelar = new CancelarVenda(repository);

  const resultados = await Promise.allSettled([
    cancelar.executar(venda.id),
    cancelar.executar(venda.id),
  ]);

  expect(resultados).toEqual([
    { status: 'fulfilled', value: cancelada },
    { status: 'rejected', reason: conflito },
  ]);
  expect(repository.atualizarStatus.mock.calls).toEqual([
    [venda.id, StatusVenda.CANCELADA, opcoes],
    [venda.id, StatusVenda.CANCELADA, opcoes],
  ]);
});
