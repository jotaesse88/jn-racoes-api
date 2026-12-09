const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { join, relative } = require('node:path');
const Produto = require('../src/domain/entities/Produto');
const Cliente = require('../src/domain/entities/Cliente');
const { Venda, StatusVenda } = require('../src/domain/entities/Venda');
const ItemVenda = require('../src/domain/entities/ItemVenda');
const ErroRepositorio = require('../src/domain/repositories/ErroRepositorio');
const CancelarVenda = require('../src/application/useCases/CancelarVenda');
const ExcluirCliente = require('../src/application/useCases/ExcluirCliente');
const ExcluirProduto = require('../src/application/useCases/ExcluirProduto');

let pasta;
let prisma;
let produtos;
let clientes;
let vendas;

beforeAll(() => {
  pasta = mkdtempSync(join(__dirname, 'sqlite-repositorios-'));
  const caminho = relative(process.cwd(), join(pasta, 'teste.db'));
  const url = `file:./${caminho.replaceAll('\\', '/')}`;

  execFileSync(
    process.execPath,
    [join(__dirname, '../prisma/migrate.js'), 'deploy'],
    {
      env: { ...process.env, DATABASE_URL: url },
    },
  );

  const env = jest.replaceProperty(process, 'env', {
    ...process.env,
    DATABASE_URL: url,
  });
  try {
    const {
      getPrismaClient,
    } = require('../src/infrastructure/database/prismaClient');
    const PrismaProdutoRepository = require('../src/infrastructure/repositories/PrismaProdutoRepository');
    const PrismaClienteRepository = require('../src/infrastructure/repositories/PrismaClienteRepository');
    const PrismaVendaRepository = require('../src/infrastructure/repositories/PrismaVendaRepository');
    prisma = getPrismaClient();
    produtos = new PrismaProdutoRepository(prisma);
    clientes = new PrismaClienteRepository();
    vendas = new PrismaVendaRepository(prisma);
  } finally {
    env.restore();
  }
}, 30000);

afterAll(async () => {
  await prisma?.$disconnect();
  if (pasta) rmSync(pasta, { recursive: true, force: true });
});

beforeEach(async () => {
  await prisma.$transaction([
    prisma.itemVenda.deleteMany(),
    prisma.venda.deleteMany(),
    prisma.produto.deleteMany(),
    prisma.cliente.deleteMany(),
  ]);
});

function novoProduto(quantidadeEmEstoque = 5) {
  return new Produto({
    nome: 'Ração fictícia',
    descricao: 'Produto de teste',
    categoria: 'Teste',
    precoCentavos: 500,
    quantidadeEmEstoque,
  });
}

function novoCliente(email = 'cliente@example.com') {
  return new Cliente({
    nome: 'Cliente fictício',
    telefone: '00000000000',
    email,
    endereco: 'Endereço fictício',
  });
}

function novaVenda(cliente, ...itensSolicitados) {
  const descontoCentavos = 100;
  const subtotalCentavos = itensSolicitados.reduce(
    (total, [produto, quantidade]) =>
      total + produto.precoCentavos * quantidade,
    0,
  );
  const venda = new Venda({
    clienteId: cliente.id,
    subtotalCentavos,
    descontoCentavos,
  });
  const itens = itensSolicitados.map(
    ([produto, quantidade]) =>
      new ItemVenda({
        vendaId: venda.id,
        produtoId: produto.id,
        quantidade,
        precoUnitarioCentavos: produto.precoCentavos,
      }),
  );
  const baixas = itens.map(({ produtoId, quantidade }) => ({
    produtoId,
    variacao: -quantidade,
  }));
  return { venda, itens, baixas };
}

test('produto pode ser criado, listado, encontrado, atualizado e excluído', async () => {
  const produto = novoProduto(0);
  const criado = await produtos.criar(produto);
  expect(criado.codigo).toBeGreaterThan(0);
  expect(criado).toEqual(new Produto({ ...produto, codigo: criado.codigo }));
  expect(await produtos.listar()).toEqual([criado]);
  expect(await produtos.buscarPorId(produto.id)).toBeInstanceOf(Produto);
  expect(await produtos.consultarEstoque(produto.id)).toBe(0);
  await expect(produtos.atualizarEstoque(produto.id, 3)).resolves.toBe(3);

  const atualizado = await produtos.atualizar(
    new Produto({ ...produto, nome: 'Novo nome', precoCentavos: 600 }),
  );
  expect(atualizado).toMatchObject({
    codigo: criado.codigo,
    nome: 'Novo nome',
    precoCentavos: 600,
    quantidadeEmEstoque: 3,
  });
  expect(atualizado.criadoEm).toEqual(produto.criadoEm);
  await produtos.excluir(produto.id);

  expect(await produtos.listar()).toEqual([]);
  expect(await produtos.buscarPorId(produto.id)).toBeNull();
  expect(await produtos.consultarEstoque(produto.id)).toBeNull();
  await expect(produtos.atualizar(produto)).rejects.toMatchObject({
    codigo: 'NAO_ENCONTRADO',
  });
});

test('estoque rejeita entradas inválidas, saldo negativo e estouro do limite', async () => {
  const produto = await produtos.criar(novoProduto(2_147_483_647));
  await expect(produtos.atualizarEstoque(produto.id, 1)).rejects.toMatchObject({
    codigo: 'LIMITE_ESTOQUE',
  });
  await expect(
    produtos.atualizarEstoque(produto.id, -2_147_483_647),
  ).resolves.toBe(0);
  await expect(produtos.atualizarEstoque(produto.id, -1)).rejects.toMatchObject(
    { codigo: 'ESTOQUE_INSUFICIENTE' },
  );
  await expect(produtos.atualizarEstoque(produto.id, 1.5)).rejects.toThrow(
    TypeError,
  );
  await expect(produtos.atualizarEstoque(undefined, 1)).rejects.toThrow(
    TypeError,
  );
  await expect(produtos.atualizarEstoque('ausente', -1)).rejects.toMatchObject({
    codigo: 'NAO_ENCONTRADO',
  });
  expect(await produtos.consultarEstoque(produto.id)).toBe(0);
});

test('cliente pode ser consultado pelo e-mail normalizado e atualizado', async () => {
  const cliente = await clientes.criar(novoCliente(' Teste@EXAMPLE.COM '));
  expect(cliente).toBeInstanceOf(Cliente);
  expect(await clientes.buscarPorId(cliente.id)).toEqual(cliente);
  expect(await clientes.buscarPorEmail(' TESTE@Example.com ')).toEqual(cliente);
  expect(await clientes.listar()).toEqual([cliente]);

  const atualizado = await clientes.atualizar(
    new Cliente({ ...cliente, email: 'novo@example.com' }),
  );
  expect(atualizado.email).toBe('novo@example.com');
  expect(await clientes.buscarPorEmail(cliente.email)).toBeNull();
  await clientes.excluir(cliente.id);
  expect(await clientes.buscarPorId(cliente.id)).toBeNull();
  await expect(clientes.excluir(cliente.id)).rejects.toMatchObject({
    codigo: 'NAO_ENCONTRADO',
  });
});

test('criação e atualização de cliente traduzem e-mail duplicado', async () => {
  const cliente = await clientes.criar(novoCliente());
  const outro = await clientes.criar(novoCliente('outro@example.com'));
  await expect(
    clientes.criar(novoCliente(cliente.email)),
  ).rejects.toMatchObject({
    name: 'ErroRepositorio',
    codigo: 'DUPLICIDADE',
  });
  await expect(
    clientes.atualizar(new Cliente({ ...outro, email: cliente.email })),
  ).rejects.toMatchObject({
    codigo: 'DUPLICIDADE',
  });
  expect(await clientes.buscarPorId(outro.id)).toEqual(outro);
});

test('registra venda e itens, guarda o preço histórico e protege as referências', async () => {
  const produto = await produtos.criar(novoProduto());
  const cliente = await clientes.criar(novoCliente());
  const { venda, itens, baixas } = novaVenda(cliente, [produto, 2]);

  const registro = await vendas.registrar(venda, itens, baixas);
  expect(registro.venda).toBeInstanceOf(Venda);
  expect(registro.itens[0]).toBeInstanceOf(ItemVenda);
  expect(registro).toEqual({ venda, itens });
  expect(await produtos.consultarEstoque(produto.id)).toBe(3);

  await produtos.atualizar(new Produto({ ...produto, precoCentavos: 700 }));
  expect(await vendas.buscarPorId(venda.id)).toEqual(registro);
  expect(await vendas.listar()).toEqual([registro]);
  expect(await vendas.consultarPorCliente(cliente.id)).toEqual([registro]);
  expect(await vendas.consultarPorCliente('ausente')).toEqual([]);
  await expect(vendas.consultarPorCliente()).rejects.toThrow(TypeError);

  await expect(produtos.excluir(produto.id)).rejects.toMatchObject({
    codigo: 'INTEGRIDADE',
  });
  await expect(clientes.excluir(cliente.id)).rejects.toMatchObject({
    codigo: 'INTEGRIDADE',
  });
});

test('reverte a venda, os itens e uma baixa anterior se o segundo produto estiver sem saldo', async () => {
  const primeiro = await produtos.criar(novoProduto(5));
  const segundo = await produtos.criar(novoProduto(0));
  const cliente = await clientes.criar(novoCliente());
  const { venda, itens, baixas } = novaVenda(
    cliente,
    [primeiro, 2],
    [segundo, 1],
  );

  await expect(vendas.registrar(venda, itens, baixas)).rejects.toMatchObject({
    codigo: 'ESTOQUE_INSUFICIENTE',
  });
  expect(await vendas.buscarPorId(venda.id)).toBeNull();
  expect(await prisma.itemVenda.count()).toBe(0);
  expect(await produtos.consultarEstoque(primeiro.id)).toBe(5);
});

test('rejeita itens incompatíveis com a venda e referências ausentes', async () => {
  const produto = await produtos.criar(novoProduto());
  const { venda, itens, baixas } = novaVenda(novoCliente(), [produto, 2]);
  await expect(vendas.registrar(venda, [])).rejects.toBeInstanceOf(
    ErroRepositorio,
  );
  await expect(
    vendas.registrar(venda, [
      new ItemVenda({ ...itens[0], vendaId: 'outra-venda' }),
    ]),
  ).rejects.toMatchObject({
    codigo: 'INTEGRIDADE',
  });
  await expect(vendas.registrar(venda, itens, baixas)).rejects.toMatchObject({
    codigo: 'INTEGRIDADE',
  });
  expect(await produtos.consultarEstoque(produto.id)).toBe(5);
  expect(await vendas.listar()).toEqual([]);
});

test('duas vendas concorrentes disputam a última unidade sem deixar venda parcial', async () => {
  const produto = await produtos.criar(novoProduto(1));
  const cliente = await clientes.criar(novoCliente());
  const tentativas = [
    novaVenda(cliente, [produto, 1]),
    novaVenda(cliente, [produto, 1]),
  ];
  const resultados = await Promise.allSettled(
    tentativas.map(({ venda, itens, baixas }) =>
      vendas.registrar(venda, itens, baixas),
    ),
  );

  expect(
    resultados.filter(({ status }) => status === 'fulfilled'),
  ).toHaveLength(1);
  expect(
    resultados.find(({ status }) => status === 'rejected').reason,
  ).toMatchObject({
    codigo: 'ESTOQUE_INSUFICIENTE',
  });
  expect(await produtos.consultarEstoque(produto.id)).toBe(0);
  expect(await vendas.listar()).toHaveLength(1);
  expect(await prisma.itemVenda.count()).toBe(1);
});

test('atualiza status e estoque atomicamente e protege contra repetição', async () => {
  const produto = await produtos.criar(novoProduto(5));
  const cliente = await clientes.criar(novoCliente());
  const { venda, itens, baixas } = novaVenda(cliente, [produto, 2]);
  await vendas.registrar(venda, itens, baixas);
  const opcoes = {
    statusEsperado: StatusVenda.CONCLUIDA,
    ajustesEstoque: [{ produtoId: produto.id, variacao: 2 }],
  };
  const cancelar = () =>
    vendas.atualizarStatus(venda.id, StatusVenda.CANCELADA, opcoes);

  await expect(
    vendas.atualizarStatus(venda.id, StatusVenda.CANCELADA, {
      ...opcoes,
      ajustesEstoque: [
        ...opcoes.ajustesEstoque,
        { produtoId: 'ausente', variacao: 1 },
      ],
    }),
  ).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
  expect((await vendas.buscarPorId(venda.id)).venda.status).toBe(
    StatusVenda.CONCLUIDA,
  );
  expect(await produtos.consultarEstoque(produto.id)).toBe(3);

  await expect(
    vendas.atualizarStatus(venda.id, StatusVenda.CANCELADA, {
      ajustesEstoque: opcoes.ajustesEstoque,
    }),
  ).rejects.toMatchObject({ codigo: 'CONFLITO_STATUS' });
  await expect(cancelar()).resolves.toMatchObject({
    venda: { status: StatusVenda.CANCELADA },
  });
  await expect(cancelar()).rejects.toMatchObject({ codigo: 'CONFLITO_STATUS' });
  expect(await produtos.consultarEstoque(produto.id)).toBe(5);
  await expect(
    vendas.atualizarStatus('ausente', StatusVenda.CANCELADA),
  ).rejects.toMatchObject({ codigo: 'NAO_ENCONTRADO' });
  await expect(vendas.atualizarStatus(venda.id, 'PENDENTE')).rejects.toThrow(
    TypeError,
  );
});

test('cancelamentos concorrentes restauram o estoque uma vez e preservam o histórico', async () => {
  const primeiro = await produtos.criar(novoProduto(5));
  const segundo = await produtos.criar(novoProduto(4));
  const cliente = await clientes.criar(novoCliente());
  const { venda, itens, baixas } = novaVenda(
    cliente,
    [primeiro, 2],
    [segundo, 1],
  );
  const registro = await vendas.registrar(venda, itens, baixas);
  expect(await produtos.consultarEstoque(primeiro.id)).toBe(3);
  expect(await produtos.consultarEstoque(segundo.id)).toBe(3);

  // As duas chamadas observam a mesma venda concluída antes de tentar a escrita real.
  const atualizarStatus = jest.fn(vendas.atualizarStatus.bind(vendas));
  const cancelar = new CancelarVenda({
    buscarPorId: jest.fn().mockResolvedValue(registro),
    atualizarStatus,
  });
  const resultados = await Promise.allSettled([
    cancelar.executar(venda.id),
    cancelar.executar(venda.id),
  ]);

  expect(atualizarStatus).toHaveBeenCalledTimes(2);
  expect(
    resultados.filter(({ status }) => status === 'fulfilled'),
  ).toHaveLength(1);
  expect(
    resultados.find(({ status }) => status === 'rejected').reason,
  ).toMatchObject({ codigo: 'CONFLITO_STATUS' });
  expect(await produtos.consultarEstoque(primeiro.id)).toBe(5);
  expect(await produtos.consultarEstoque(segundo.id)).toBe(4);
  expect(await vendas.buscarPorId(venda.id)).toEqual({
    venda: { ...registro.venda, status: StatusVenda.CANCELADA },
    itens: registro.itens,
  });
  await expect(
    new ExcluirCliente(clientes).executar(cliente.id),
  ).rejects.toMatchObject({ codigo: 'INTEGRIDADE' });
  await expect(
    new ExcluirProduto(produtos).executar(primeiro.id),
  ).rejects.toMatchObject({ codigo: 'INTEGRIDADE' });
});
