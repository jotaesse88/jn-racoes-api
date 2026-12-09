const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { join, relative } = require('node:path');

let directory;
let prisma;
let getPrismaClient;

beforeAll(() => {
  directory = mkdtempSync(join(__dirname, 'sqlite-'));
  const databasePath = relative(process.cwd(), join(directory, 'teste.db'));
  const databaseUrl = `file:./${databasePath.replaceAll('\\', '/')}`;

  execFileSync(
    process.execPath,
    [join(__dirname, '../prisma/migrate.js'), 'deploy'],
    {
      env: { ...process.env, DATABASE_URL: databaseUrl },
    },
  );

  const env = jest.replaceProperty(process, 'env', {
    ...process.env,
    DATABASE_URL: databaseUrl,
  });
  try {
    ({
      getPrismaClient,
    } = require('../src/infrastructure/database/prismaClient'));
    prisma = getPrismaClient();
  } finally {
    env.restore();
  }
}, 15000);

afterAll(async () => {
  await prisma?.$disconnect();
  if (directory) {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('reutiliza o Prisma Client no processo', () => {
  expect(getPrismaClient()).toBe(prisma);
});

test('persiste e consulta os relacionamentos e preserva o preço histórico', async () => {
  const cliente = await prisma.cliente.create({
    data: {
      nome: 'Cliente fictício',
      telefone: '00000000000',
      email: 'cliente@example.com',
      endereco: 'Endereço fictício',
    },
  });
  const produto = await prisma.produto.create({
    data: {
      codigo: 1,
      nome: 'Ração fictícia',
      descricao: 'Produto de teste',
      categoria: 'Teste',
      precoCentavos: 1250,
      quantidadeEmEstoque: 10,
    },
  });
  const venda = await prisma.venda.create({
    data: {
      clienteId: cliente.id,
      subtotalCentavos: 2500,
      descontoCentavos: 100,
      totalCentavos: 2400,
      itens: {
        create: {
          produtoId: produto.id,
          quantidade: 2,
          precoUnitarioCentavos: 1250,
          subtotalCentavos: 2500,
        },
      },
    },
  });
  await prisma.produto.update({
    where: { id: produto.id },
    data: { precoCentavos: 1500 },
  });

  const registro = await prisma.cliente.findUnique({
    where: { id: cliente.id },
    include: { vendas: { include: { itens: { include: { produto: true } } } } },
  });
  expect(registro.vendas).toMatchObject([
    {
      id: venda.id,
      totalCentavos: 2400,
      status: 'CONCLUIDA',
      itens: [
        {
          vendaId: venda.id,
          precoUnitarioCentavos: 1250,
          produto: { precoCentavos: 1500 },
        },
      ],
    },
  ]);
  await expect(
    prisma.produto.delete({ where: { id: produto.id } }),
  ).rejects.toMatchObject({ code: 'P2003' });
  await expect(
    prisma.venda.create({
      data: {
        clienteId: 'inexistente',
        subtotalCentavos: 100,
        totalCentavos: 100,
      },
    }),
  ).rejects.toMatchObject({ code: 'P2003' });
  await expect(
    prisma.cliente.create({
      data: {
        nome: cliente.nome,
        telefone: cliente.telefone,
        endereco: cliente.endereco,
        email: cliente.email,
      },
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
  await expect(
    prisma.$executeRaw`UPDATE "Venda" SET "status" = 'PENDENTE' WHERE "id" = ${venda.id}`,
  ).rejects.toThrow(/CHECK constraint failed/);
  await expect(
    prisma.$executeRaw`UPDATE "Venda" SET "totalCentavos" = 1 WHERE "id" = ${venda.id}`,
  ).rejects.toThrow(/CHECK constraint failed/);
  await expect(
    prisma.$executeRaw`UPDATE "Produto" SET "precoCentavos" = 1.5 WHERE "id" = ${produto.id}`,
  ).rejects.toThrow(/CHECK constraint failed/);
  await expect(
    prisma.$executeRaw`UPDATE "ItemVenda" SET "subtotalCentavos" = 1 WHERE "vendaId" = ${venda.id}`,
  ).rejects.toThrow(/CHECK constraint failed/);
});
