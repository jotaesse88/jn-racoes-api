const CadastrarProduto = require('../src/application/useCases/CadastrarProduto');
const ListarProdutos = require('../src/application/useCases/ListarProdutos');
const BuscarProduto = require('../src/application/useCases/BuscarProduto');
const AtualizarProduto = require('../src/application/useCases/AtualizarProduto');
const ExcluirProduto = require('../src/application/useCases/ExcluirProduto');
const Produto = require('../src/domain/entities/Produto');
const ErroRepositorio = require('../src/domain/repositories/ErroRepositorio');

const dados = {
  nome: 'Ração',
  descricao: 'Descrição',
  categoria: 'Teste',
  precoCentavos: 500,
  quantidadeEmEstoque: 4,
};
const produto = new Produto(dados);
let repository;

beforeEach(() => {
  repository = {
    criar: jest.fn(async (registro) => registro),
    listar: jest.fn().mockResolvedValue([produto]),
    buscarPorId: jest.fn().mockResolvedValue(produto),
    atualizar: jest.fn(async (registro) => registro),
    excluir: jest.fn().mockResolvedValue(undefined),
  };
});

test('cadastra entidade validada com estoque inicial', async () => {
  const registro = await new CadastrarProduto(repository).executar(dados);
  expect(registro).toBeInstanceOf(Produto);
  expect(registro).toMatchObject(dados);
  expect(repository.criar).toHaveBeenCalledWith(registro);
});

test.each([
  { precoCentavos: 0 },
  { precoCentavos: 1.2 },
  { quantidadeEmEstoque: -1 },
  { quantidadeEmEstoque: 1.2 },
])('rejeita cadastro inválido %p', async (campos) => {
  await expect(
    new CadastrarProduto(repository).executar({ ...dados, ...campos }),
  ).rejects.toThrow(RangeError);
  expect(repository.criar).not.toHaveBeenCalled();
});

test('lista produtos e encontra um produto pelo ID normalizado', async () => {
  await expect(new ListarProdutos(repository).executar()).resolves.toEqual([
    produto,
  ]);
  expect(repository.listar).toHaveBeenCalledWith({});
  await expect(
    new BuscarProduto(repository).executar(` ${produto.id} `),
  ).resolves.toBe(produto);
  expect(repository.buscarPorId).toHaveBeenCalledWith(produto.id);
});

test('atualiza o cadastro e mantém a identidade, o estoque e os demais campos', async () => {
  const atualizado = await new AtualizarProduto(repository).executar(
    produto.id,
    { precoCentavos: 700 },
  );
  expect(atualizado).toBeInstanceOf(Produto);
  expect(atualizado).toEqual({ ...produto, precoCentavos: 700 });
  expect(repository.atualizar).toHaveBeenCalledWith(atualizado);
});

test('rejeita preço inválido na atualização', async () => {
  await expect(
    new AtualizarProduto(repository).executar(produto.id, {
      precoCentavos: -1,
    }),
  ).rejects.toThrow(RangeError);
  expect(repository.atualizar).not.toHaveBeenCalled();
});

test('rejeita alteração de estoque pela atualização cadastral', async () => {
  await expect(
    new AtualizarProduto(repository).executar(produto.id, {
      quantidadeEmEstoque: 10,
    }),
  ).rejects.toThrow(/quantidade em estoque/);
  expect(repository.atualizar).not.toHaveBeenCalled();
});

test('rejeita busca e atualização de produto ausente', async () => {
  repository.buscarPorId.mockResolvedValue(null);
  await expect(
    new BuscarProduto(repository).executar('ausente'),
  ).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
  await expect(
    new AtualizarProduto(repository).executar('ausente', {
      precoCentavos: 500,
    }),
  ).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
  expect(repository.atualizar).not.toHaveBeenCalled();
});

test('exclui um produto pelo ID normalizado', async () => {
  await expect(
    new ExcluirProduto(repository).executar(` ${produto.id} `),
  ).resolves.toBeUndefined();
  expect(repository.excluir).toHaveBeenCalledWith(produto.id);
});

test.each(['INTEGRIDADE', 'NAO_ENCONTRADO'])(
  'propaga o erro %s ao excluir produto',
  async (codigo) => {
    const erro = new ErroRepositorio(codigo, 'Exclusão recusada.');
    repository.excluir.mockRejectedValue(erro);
    await expect(
      new ExcluirProduto(repository).executar(produto.id),
    ).rejects.toBe(erro);
  },
);
