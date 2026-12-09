const CadastrarCliente = require('../src/application/useCases/CadastrarCliente');
const ListarClientes = require('../src/application/useCases/ListarClientes');
const BuscarCliente = require('../src/application/useCases/BuscarCliente');
const AtualizarCliente = require('../src/application/useCases/AtualizarCliente');
const ExcluirCliente = require('../src/application/useCases/ExcluirCliente');
const Cliente = require('../src/domain/entities/Cliente');
const ErroRepositorio = require('../src/domain/repositories/ErroRepositorio');

const dados = {
  nome: 'Cliente fictício',
  telefone: '00000000000',
  email: 'cliente@example.com',
  endereco: 'Endereço fictício',
};
const cliente = new Cliente(dados);
let repository;

beforeEach(() => {
  repository = {
    criar: jest.fn(async (registro) => registro),
    listar: jest.fn().mockResolvedValue([cliente]),
    buscarPorId: jest.fn().mockResolvedValue(cliente),
    buscarPorEmail: jest.fn().mockResolvedValue(null),
    atualizar: jest.fn(async (registro) => registro),
    excluir: jest.fn().mockResolvedValue(undefined),
  };
});

test('normaliza o e-mail antes de consultar duplicidade e cadastrar', async () => {
  const registro = await new CadastrarCliente(repository).executar({
    ...dados,
    email: ' CLIENTE@EXAMPLE.COM ',
  });
  expect(registro).toBeInstanceOf(Cliente);
  expect(registro).toMatchObject(dados);
  expect(repository.buscarPorEmail).toHaveBeenCalledWith(dados.email);
  expect(repository.criar).toHaveBeenCalledWith(registro);
});

test('rejeita e-mail inválido sem consultar nem gravar', async () => {
  await expect(
    new CadastrarCliente(repository).executar({ ...dados, email: 'inválido' }),
  ).rejects.toThrow(TypeError);
  expect(repository.buscarPorEmail).not.toHaveBeenCalled();
  expect(repository.criar).not.toHaveBeenCalled();
});

test('recusa cadastrar e-mail em uso', async () => {
  repository.buscarPorEmail.mockResolvedValue(cliente);
  await expect(
    new CadastrarCliente(repository).executar(dados),
  ).rejects.toMatchObject({ codigo: 'DUPLICIDADE' });
  expect(repository.criar).not.toHaveBeenCalled();
});

test('propaga duplicidade detectada na escrita após a consulta', async () => {
  const erro = new ErroRepositorio('DUPLICIDADE', 'E-mail já cadastrado.');
  repository.criar.mockRejectedValue(erro);
  await expect(new CadastrarCliente(repository).executar(dados)).rejects.toBe(
    erro,
  );
});

test('lista clientes e encontra um cliente pelo ID normalizado', async () => {
  await expect(new ListarClientes(repository).executar()).resolves.toEqual([
    cliente,
  ]);
  expect(repository.listar).toHaveBeenCalledWith({});
  await expect(
    new BuscarCliente(repository).executar(` ${cliente.id} `),
  ).resolves.toBe(cliente);
  expect(repository.buscarPorId).toHaveBeenCalledWith(cliente.id);
});

test('atualiza o cliente mantendo o próprio e-mail e os demais dados', async () => {
  const atualizado = await new AtualizarCliente(repository).executar(
    cliente.id,
    { nome: 'Novo nome', email: ' CLIENTE@EXAMPLE.COM ' },
  );
  expect(atualizado).toBeInstanceOf(Cliente);
  expect(atualizado).toEqual({ ...cliente, nome: 'Novo nome' });
  expect(repository.buscarPorEmail).not.toHaveBeenCalled();
  expect(repository.atualizar).toHaveBeenCalledWith(atualizado);
});

test('permite trocar o e-mail por um disponível e o normaliza', async () => {
  const atualizado = await new AtualizarCliente(repository).executar(
    cliente.id,
    { email: ' OUTRO@EXAMPLE.COM ' },
  );
  expect(repository.buscarPorEmail).toHaveBeenCalledWith('outro@example.com');
  expect(repository.atualizar).toHaveBeenCalledWith(atualizado);
  expect(atualizado.email).toBe('outro@example.com');
});

test('recusa trocar o e-mail por um já cadastrado', async () => {
  repository.buscarPorEmail.mockResolvedValue(
    new Cliente({ ...dados, email: 'outro@example.com' }),
  );
  await expect(
    new AtualizarCliente(repository).executar(cliente.id, {
      email: 'outro@example.com',
    }),
  ).rejects.toMatchObject({ codigo: 'DUPLICIDADE' });
  expect(repository.atualizar).not.toHaveBeenCalled();
});

test('rejeita busca e atualização de cliente ausente', async () => {
  repository.buscarPorId.mockResolvedValue(null);
  await expect(
    new BuscarCliente(repository).executar('ausente'),
  ).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
  await expect(
    new AtualizarCliente(repository).executar('ausente', dados),
  ).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
  expect(repository.atualizar).not.toHaveBeenCalled();
});

test('exclui um cliente pelo ID normalizado', async () => {
  await expect(
    new ExcluirCliente(repository).executar(` ${cliente.id} `),
  ).resolves.toBeUndefined();
  expect(repository.excluir).toHaveBeenCalledWith(cliente.id);
});

test.each(['INTEGRIDADE', 'NAO_ENCONTRADO'])(
  'propaga o erro %s ao excluir cliente',
  async (codigo) => {
    const erro = new ErroRepositorio(codigo, 'Exclusão recusada.');
    repository.excluir.mockRejectedValue(erro);
    await expect(
      new ExcluirCliente(repository).executar(cliente.id),
    ).rejects.toBe(erro);
  },
);
