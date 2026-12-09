const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { mkdtempSync, rmSync } = require('node:fs');
const { dirname, join, relative } = require('node:path');
const request = require('supertest');

const produto = {
  nome: 'Ração de teste',
  descricao: 'Produto fictício',
  categoria: 'Rações',
  precoCentavos: 503,
  quantidadeEmEstoque: 12,
};
const cliente = {
  nome: 'Cliente fictício',
  telefone: '00000000000',
  email: ' FICTICIO@EXAMPLE.COM ',
  endereco: 'Endereço fictício',
};

let pasta;
let prisma;
let api;

beforeAll(() => {
  pasta = mkdtempSync(join(__dirname, 'sqlite-api-'));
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
    prisma = getPrismaClient();
    api = request(require('../src/app'));
  } finally {
    env.restore();
  }
}, 30000);

afterAll(async () => {
  await prisma?.$disconnect();
  if (pasta && dirname(pasta) === __dirname) {
    rmSync(pasta, { recursive: true, force: true });
  }
});

beforeEach(async () => {
  await prisma.$transaction([
    prisma.itemVenda.deleteMany(),
    prisma.venda.deleteMany(),
    prisma.cliente.deleteMany(),
    prisma.produto.deleteMany(),
  ]);
});

function erro(consulta, status, codigo) {
  return consulta
    .expect(status)
    .expect('Content-Type', /application\/json/)
    .expect(({ body }) => {
      expect(body).toEqual({ codigo, mensagem: expect.any(String) });
    });
}

async function prepararVenda() {
  const { body: produtoCriado } = await api
    .post('/api/produtos')
    .send(produto)
    .expect(201);
  const { body: clienteCriado } = await api
    .post('/api/clientes')
    .send(cliente)
    .expect(201);
  return {
    clienteId: clienteCriado.id,
    itens: [{ produtoId: produtoCriado.id, quantidade: 2 }],
  };
}

test('CRUD de produtos mantém preços em centavos e preserva estoque no PUT', async () => {
  await api.get('/api/produtos').expect(200, []);
  const criado = await api.post('/api/produtos').send(produto).expect(201);
  expect(criado.body.codigo).toBe('001');
  const caminho = `/api/produtos/${criado.body.id}`;
  expect(criado.headers.location).toBe(caminho);
  expect(criado.body).toMatchObject(produto);
  await api.get(caminho).expect(200, criado.body);

  const atualizado = await api
    .put(caminho)
    .send({ precoCentavos: 610 })
    .expect(200);
  expect(atualizado.body).toMatchObject({ ...produto, precoCentavos: 610 });
  await api.get('/api/produtos').expect(200, [atualizado.body]);
  const excluido = await api.delete(caminho).expect(204);
  expect(excluido.text).toBe('');
  await erro(api.get(caminho), 404, 'NAO_ENCONTRADO');
  await erro(api.delete(caminho), 404, 'NAO_ENCONTRADO');
});

test('CRUD de clientes normaliza e-mail e impede duplicidade no cadastro e na edição', async () => {
  await api.get('/api/clientes').expect(200, []);
  const criado = await api.post('/api/clientes').send(cliente).expect(201);
  const caminho = `/api/clientes/${criado.body.id}`;
  expect(criado.headers.location).toBe(caminho);
  expect(criado.body.email).toBe('ficticio@example.com');
  await api.get(caminho).expect(200, criado.body);
  await erro(api.post('/api/clientes').send(cliente), 409, 'DUPLICIDADE');

  const outro = await api
    .post('/api/clientes')
    .send({ ...cliente, email: 'outro@example.com' })
    .expect(201);
  await erro(
    api.put(caminho).send({ email: ' OUTRO@EXAMPLE.COM ' }),
    409,
    'DUPLICIDADE',
  );
  const atualizado = await api
    .put(caminho)
    .send({ endereco: 'Novo endereço fictício' })
    .expect(200);
  const listagem = await api.get('/api/clientes').expect(200);
  expect(listagem.body).toHaveLength(2);
  expect(listagem.body).toEqual(
    expect.arrayContaining([atualizado.body, outro.body]),
  );
  await api.delete(caminho).expect(204);
  await erro(
    api.put(caminho).send({ nome: 'Outro nome' }),
    404,
    'NAO_ENCONTRADO',
  );
  await erro(api.get(caminho), 404, 'NAO_ENCONTRADO');
});

test('registra, consulta e cancela venda, preservando preços e restaurando estoque', async () => {
  const pedido = await prepararVenda();
  const caminhoProduto = `/api/produtos/${pedido.itens[0].produtoId}`;
  const caminhoCliente = `/api/clientes/${pedido.clienteId}`;
  await api.get('/api/vendas').expect(200, []);
  await api.get(`${caminhoCliente}/vendas`).expect(200, []);

  const criada = await api.post('/api/vendas').send(pedido).expect(201);
  const caminhoVenda = `/api/vendas/${criada.body.venda.id}`;
  expect(criada.headers.location).toBe(caminhoVenda);
  expect(criada.body.venda).toMatchObject({
    status: 'CONCLUIDA',
    subtotalCentavos: 1006,
    descontoCentavos: 0,
    totalCentavos: 1006,
  });
  expect(criada.body.itens[0]).toMatchObject({
    precoUnitarioCentavos: 503,
    quantidade: 2,
    subtotalCentavos: 1006,
  });
  const saldo = await api.get(caminhoProduto).expect(200);
  expect(saldo.body.quantidadeEmEstoque).toBe(10);
  await api.put(caminhoProduto).send({ precoCentavos: 725 }).expect(200);
  await api.get(caminhoVenda).expect(200, criada.body);
  await api.get('/api/vendas').expect(200, [criada.body]);
  await api.get(`${caminhoCliente}/vendas`).expect(200, [criada.body]);
  await erro(api.delete(caminhoProduto), 409, 'INTEGRIDADE');
  await erro(api.delete(caminhoCliente), 409, 'INTEGRIDADE');

  const esperada = {
    ...criada.body,
    venda: { ...criada.body.venda, status: 'CANCELADA' },
  };
  await api.patch(`${caminhoVenda}/cancelar`).expect(200, esperada);
  await erro(api.patch(`${caminhoVenda}/cancelar`), 409, 'CONFLITO_STATUS');
  const restaurado = await api.get(caminhoProduto).expect(200);
  expect(restaurado.body).toMatchObject({
    quantidadeEmEstoque: 12,
    precoCentavos: 725,
  });
  await erro(api.delete(caminhoVenda), 404, 'ROTA_NAO_ENCONTRADA');
  await api.get(caminhoVenda).expect(200, esperada);
  await erro(api.delete(caminhoProduto), 409, 'INTEGRIDADE');
  await erro(api.delete(caminhoCliente), 409, 'INTEGRIDADE');
});

test.each([
  [{ tipo: 'SEM_DESCONTO' }, 10, 0],
  [{ tipo: 'PERCENTUAL', percentual: 25 }, 2, 252],
  [{ tipo: 'PERCENTUAL', percentual: 100 }, 2, 1006],
  [{ tipo: 'POR_QUANTIDADE' }, 9, 0],
  [{ tipo: 'POR_QUANTIDADE' }, 10, 252],
])(
  'seleciona desconto %p pela requisição de %i unidades',
  async (desconto, quantidade, esperado) => {
    const pedido = await prepararVenda();
    pedido.itens[0].quantidade = quantidade;
    const { body } = await api
      .post('/api/vendas')
      .send({ ...pedido, desconto })
      .expect(201);
    expect(body.venda).toMatchObject({
      subtotalCentavos: quantidade * 503,
      descontoCentavos: esperado,
      totalCentavos: quantidade * 503 - esperado,
    });
  },
);

test('estoque insuficiente impede gravação e mantém o saldo', async () => {
  const pedido = await prepararVenda();
  pedido.itens[0].quantidade = 13;
  await erro(api.post('/api/vendas').send(pedido), 409, 'ESTOQUE_INSUFICIENTE');
  await api.get('/api/vendas').expect(200, []);
  const { body } = await api
    .get(`/api/produtos/${pedido.itens[0].produtoId}`)
    .expect(200);
  expect(body.quantidadeEmEstoque).toBe(12);
});

test('recusa referências válidas em formato mas inexistentes', async () => {
  const pedido = await prepararVenda();
  const ausente = randomUUID();
  await erro(
    api.post('/api/vendas').send({ ...pedido, clienteId: ausente }),
    404,
    'NAO_ENCONTRADO',
  );
  await erro(
    api
      .post('/api/vendas')
      .send({ ...pedido, itens: [{ produtoId: ausente, quantidade: 1 }] }),
    404,
    'NAO_ENCONTRADO',
  );
  await erro(api.get(`/api/vendas/${ausente}`), 404, 'NAO_ENCONTRADO');
  await erro(
    api.patch(`/api/vendas/${ausente}/cancelar`),
    404,
    'NAO_ENCONTRADO',
  );
  await api.get(`/api/clientes/${ausente}/vendas`).expect(200, []);
});

test.each([
  ['post', '/api/produtos', { ...produto, precoCentavos: 3.5 }],
  ['post', '/api/produtos', { ...produto, quantidadeEmEstoque: -1 }],
  ['post', '/api/produtos', { ...produto, precoCentavos: 2_147_483_648 }],
  ['post', '/api/produtos', { ...produto, precoCentavos: '500' }],
  ['post', '/api/produtos', { ...produto, id: randomUUID() }],
  ['post', '/api/produtos', { nome: 'Só nome' }],
  ['post', '/api/produtos', { ...produto, nome: '   ' }],
  ['post', '/api/clientes', { ...cliente, email: 'inválido' }],
  ['post', '/api/clientes', { ...cliente, telefone: 123 }],
  ['put', `/api/produtos/${randomUUID()}`, { quantidadeEmEstoque: 3 }],
  ['put', `/api/clientes/${randomUUID()}`, {}],
  ['get', '/api/produtos/id-invalido', undefined],
  ['get', '/api/clientes/%E0%A4%A', undefined],
  ['get', '/api/produtos?limite=2', undefined],
  ['patch', `/api/vendas/${randomUUID()}/cancelar`, { status: 'CANCELADA' }],
])('rejeita entrada inválida em %s %s', async (metodo, caminho, corpo) => {
  const consulta = api[metodo](caminho);
  if (corpo !== undefined) consulta.send(corpo);
  await erro(consulta, 400, 'DADOS_INVALIDOS');
});

const item = { produtoId: randomUUID(), quantidade: 1 };
test.each([
  { clienteId: 'inválido' },
  { itens: [] },
  { itens: [{ ...item, produtoId: 'inválido' }] },
  { itens: [{ ...item, quantidade: 0 }] },
  { itens: [{ ...item, quantidade: 1.1 }] },
  { itens: [{ ...item, precoUnitarioCentavos: 1 }] },
  { totalCentavos: 1 },
  { desconto: { tipo: 'PERCENTUAL', percentual: -1 } },
  { desconto: { tipo: 'PERCENTUAL', percentual: 101 } },
  { desconto: { tipo: 'PERCENTUAL', percentual: '25' } },
  { desconto: { tipo: 'PERCENTUAL' } },
  { desconto: { tipo: 'POR_QUANTIDADE', percentual: 25 } },
  { desconto: { tipo: 'OUTRO' } },
])('rejeita campos inválidos na venda %p', async (dados) => {
  await erro(
    api
      .post('/api/vendas')
      .send({ clienteId: randomUUID(), itens: [item], ...dados }),
    400,
    'DADOS_INVALIDOS',
  );
});

test('traduz rejeição de itens repetidos pelo caso de uso para 400', async () => {
  const pedido = await prepararVenda();
  await erro(
    api
      .post('/api/vendas')
      .send({ ...pedido, itens: [...pedido.itens, ...pedido.itens] }),
    400,
    'DADOS_INVALIDOS',
  );
  await api.get('/api/vendas').expect(200, []);
});

test('responde com JSON padronizado para rota inexistente e corpo malformado', async () => {
  await erro(api.get('/rota-inexistente'), 404, 'ROTA_NAO_ENCONTRADA');
  await erro(api.get('/api/rota-inexistente'), 404, 'ROTA_NAO_ENCONTRADA');
  await erro(
    api
      .post('/api/produtos')
      .set('Content-Type', 'application/json')
      .send('{"nome":'),
    400,
    'JSON_MALFORMADO',
  );
});

test('oculta detalhes internos de falhas inesperadas (500)', async () => {
  const PrismaProdutoRepository = require('../src/infrastructure/repositories/PrismaProdutoRepository');
  const listar = jest
    .spyOn(PrismaProdutoRepository.prototype, 'listar')
    .mockRejectedValueOnce(new RangeError('Detalhe interno fictício do banco'));
  try {
    await erro(api.get('/api/produtos'), 500, 'ERRO_INTERNO');
  } finally {
    listar.mockRestore();
  }
});

test('os exemplos publicados registram vendas e preservam os valores documentados', async () => {
  const {
    body: { paths },
  } = await api.get('/api-docs/swagger.json').expect(200);
  const json = 'application/json';
  const cadastros =
    paths['/api/produtos'].post.requestBody.content[json].examples;
  const cadastro =
    paths['/api/clientes'].post.requestBody.content[json].examples.fazenda
      .value;
  const { body: comprador } = await api
    .post('/api/clientes')
    .send(cadastro)
    .expect(201);
  const { body: silagem } = await api
    .post('/api/produtos')
    .send(cadastros.silagem.value)
    .expect(201);
  const { body: feno } = await api
    .post('/api/produtos')
    .send(cadastros.feno.value)
    .expect(201);
  const produtos = [silagem, feno];
  const operacao = paths['/api/vendas'].post;
  const pedidos = operacao.requestBody.content[json].examples;
  const respostas = operacao.responses['201'].content[json].examples;

  for (const [tipo, { value: pedido }] of Object.entries(pedidos)) {
    const { body: registro } = await api
      .post('/api/vendas')
      .send({
        ...pedido,
        clienteId: comprador.id,
        itens: pedido.itens.map((item, i) => ({
          ...item,
          produtoId: produtos[i].id,
        })),
      })
      .expect(201);
    const esperado = respostas[tipo].value;
    expect(registro.venda).toEqual({
      ...esperado.venda,
      id: expect.any(String),
      clienteId: comprador.id,
      dataVenda: expect.any(String),
    });
    expect(registro.itens).toHaveLength(esperado.itens.length);
    expect(registro.itens).toEqual(
      expect.arrayContaining(
        esperado.itens.map((item, i) => ({
          ...item,
          id: expect.any(String),
          vendaId: registro.venda.id,
          produtoId: produtos[i].id,
        })),
      ),
    );
    const { body: cancelada } = await api
      .patch(`/api/vendas/${registro.venda.id}/cancelar`)
      .expect(200);
    expect(cancelada).toEqual({
      ...registro,
      venda: { ...registro.venda, status: 'CANCELADA' },
    });
  }
});

test('cadastros concorrentes recebem códigos distintos e os excluídos nunca são reutilizados', async () => {
  const criados = await Promise.all(
    Array.from({ length: 6 }, (_, indice) =>
      api
        .post('/api/produtos')
        .send({ ...produto, nome: `Produto fictício ${indice}` })
        .expect(201),
    ),
  );
  const ordenados = criados
    .map(({ body }) => body)
    .sort((a, b) => Number(a.codigo) - Number(b.codigo));
  const primeiroCodigo = Number(ordenados[0].codigo);
  expect(ordenados.map(({ codigo }) => Number(codigo))).toEqual(
    Array.from({ length: 6 }, (_, i) => primeiroCodigo + i),
  );

  const ultimo = ordenados.at(-1);
  await api.delete(`/api/produtos/${ultimo.id}`).expect(204);
  const { body: novo } = await api
    .post('/api/produtos')
    .send(produto)
    .expect(201);
  expect(Number(novo.codigo)).toBe(Number(ultimo.codigo) + 1);
});

test('filtra produtos por nome parcial, código exato, categoria e limite de estoque', async () => {
  const { body: silagem } = await api
    .post('/api/produtos')
    .send({
      ...produto,
      nome: 'Silagem de milho',
      categoria: 'Rações',
      quantidadeEmEstoque: 5,
    })
    .expect(201);
  const { body: outra } = await api
    .post('/api/produtos')
    .send({
      ...produto,
      nome: 'Silagem de sorgo',
      categoria: 'Rações',
      quantidadeEmEstoque: 6,
    })
    .expect(201);
  const { body: feno } = await api
    .post('/api/produtos')
    .send({
      ...produto,
      nome: 'Feno',
      categoria: 'Volumosos',
      quantidadeEmEstoque: 0,
    })
    .expect(201);

  await api
    .get('/api/produtos?nome=SILAGEM')
    .expect(200)
    .expect(({ body }) => {
      expect(body).toHaveLength(2);
      expect(body).toEqual(expect.arrayContaining([silagem, outra]));
    });
  await api
    .get('/api/produtos')
    .query({ codigo: silagem.codigo })
    .expect(200, [silagem]);
  await api
    .get('/api/produtos')
    .query({ codigo: String(Number(silagem.codigo)), categoria: 'volumosos' })
    .expect(200, []);
  await api
    .get('/api/produtos')
    .query({ nome: 'ilagem', categoria: 'racoes', estoqueBaixo: 'true' })
    .expect(200, [silagem]);
  await api.get('/api/produtos?estoqueBaixo=false').expect(200, [outra]);
  await api
    .get('/api/produtos?estoqueBaixo=true')
    .expect(200)
    .expect(({ body }) => {
      expect(body).toHaveLength(2);
      expect(body).toEqual(expect.arrayContaining([silagem, feno]));
    });

  const { body: atualizado } = await api
    .put(`/api/produtos/${silagem.id}`)
    .send({ nome: 'Silagem de milho revisada' })
    .expect(200);
  expect(atualizado.codigo).toBe(silagem.codigo);
  await erro(
    api.put(`/api/produtos/${silagem.id}`).send({ codigo: '999' }),
    400,
    'DADOS_INVALIDOS',
  );
  await erro(
    api.post('/api/produtos').send({ ...produto, codigo: '999' }),
    400,
    'DADOS_INVALIDOS',
  );
});

test('combina pesquisas parciais de clientes por nome, telefone e e-mail', async () => {
  const { body: saoJose } = await api
    .post('/api/clientes')
    .send({
      ...cliente,
      nome: 'Fazenda São José',
      telefone: '+55 (85) 91234-0000',
      email: 'saojose@example.com',
    })
    .expect(201);
  const { body: saoJoao } = await api
    .post('/api/clientes')
    .send({
      ...cliente,
      nome: 'Fazenda São João',
      telefone: '(85) 95555-1000',
      email: 'saojoao@example.com',
    })
    .expect(201);

  await api
    .get('/api/clientes')
    .query({ nome: 'SAO' })
    .expect(200)
    .expect(({ body }) => {
      expect(body).toHaveLength(2);
      expect(body).toEqual(expect.arrayContaining([saoJose, saoJoao]));
    });
  await api
    .get('/api/clientes')
    .query({ telefone: '1234-0000' })
    .expect(200, [saoJose]);
  await api
    .get('/api/clientes')
    .query({ email: 'JOAO@EXAMPLE' })
    .expect(200, [saoJoao]);
  await api
    .get('/api/clientes')
    .query({ nome: 'fazenda', email: 'saojose', telefone: '(85) 91234' })
    .expect(200, [saoJose]);
  await api
    .get('/api/clientes')
    .query({ email: 'saojose', telefone: '5555' })
    .expect(200, []);
});

test('combina status, cliente e limites inclusivos de datas no histórico de vendas', async () => {
  const pedido = await prepararVenda();
  const { body: outroCliente } = await api
    .post('/api/clientes')
    .send({ ...cliente, email: 'historico@example.com' })
    .expect(201);

  async function registrar(clienteId, dataVenda) {
    const { body } = await api
      .post('/api/vendas')
      .send({ ...pedido, clienteId })
      .expect(201);
    await prisma.venda.update({
      where: { id: body.venda.id },
      data: { dataVenda: new Date(dataVenda) },
    });
    return body.venda.id;
  }

  const primeiro = await registrar(
    pedido.clienteId,
    '2026-03-01T00:00:00.000Z',
  );
  await prisma.$executeRaw`UPDATE Venda SET dataVenda = '2026-03-01 00:00:00' WHERE id = ${primeiro}`;
  const ultimo = await registrar(pedido.clienteId, '2026-03-01T23:59:59.999Z');
  const fora = await registrar(pedido.clienteId, '2026-03-02T00:00:00.000Z');
  const outro = await registrar(outroCliente.id, '2026-03-01T12:00:00.000Z');
  await api.patch(`/api/vendas/${ultimo}/cancelar`).expect(200);

  const dia = { dataInicio: '2026-03-01', dataFim: '2026-03-01' };
  function ids(esperados) {
    return ({ body }) =>
      expect(body.map(({ venda }) => venda.id)).toEqual(esperados);
  }
  await api
    .get('/api/vendas')
    .query(dia)
    .expect(200)
    .expect(ids([ultimo, outro, primeiro]));
  await api
    .get('/api/vendas')
    .query({ clienteId: pedido.clienteId, status: 'CONCLUIDA', ...dia })
    .expect(200)
    .expect(ids([primeiro]));
  await api
    .get('/api/vendas')
    .query({ dataInicio: '2026-03-02' })
    .expect(200)
    .expect(ids([fora]));
  await api
    .get('/api/vendas')
    .query({ dataFim: '2026-03-01', status: 'CANCELADA' })
    .expect(200)
    .expect(ids([ultimo]));
  await api
    .get(`/api/clientes/${pedido.clienteId}/vendas`)
    .query({ ...dia, status: 'CANCELADA' })
    .expect(200)
    .expect(ids([ultimo]));
});

test.each([
  ['/api/produtos?codigo=000'],
  ['/api/produtos?codigo=2147483648'],
  ['/api/produtos?codigo=abc'],
  ['/api/produtos?nome=%20'],
  ['/api/produtos?nome=a&nome=b'],
  ['/api/produtos?estoqueBaixo=1'],
  ['/api/clientes?telefone=abc'],
  ['/api/clientes?email='],
  ['/api/vendas?status=PENDENTE'],
  ['/api/vendas?clienteId=invalido'],
  ['/api/vendas?dataInicio=2026-02-30'],
  ['/api/vendas?dataInicio=2026-03-02&dataFim=2026-03-01'],
  [`/api/clientes/${randomUUID()}/vendas?clienteId=${randomUUID()}`],
])('rejeita filtros inválidos em %s', async (rota) => {
  await erro(api.get(rota), 400, 'DADOS_INVALIDOS');
});
