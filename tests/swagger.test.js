const request = require('supertest');
const app = require('../src/app');
const swagger = require('../swagger.json');
const {
  cadastroProduto,
  atualizacaoProduto,
  filtrosProduto,
} = require('../src/interfaces/validators/produto');
const {
  cadastroCliente,
  atualizacaoCliente,
  filtrosCliente,
} = require('../src/interfaces/validators/cliente');
const {
  registroVenda,
  filtrosVenda,
  filtrosVendasDoCliente,
} = require('../src/interfaces/validators/venda');

const json = 'application/json';

test('serve a interface, os recursos estáticos e o contrato Swagger em português brasileiro', async () => {
  const appHttp = request(app);
  const entrada = await appHttp.get('/api-docs').expect(301);
  expect(entrada.headers.location).toBe('/api-docs/');
  const html = await appHttp.get(entrada.headers.location).expect(200);
  expect(html.text).toContain('<html lang="pt-BR">');
  expect(html.text).toContain('JN Rações API');
  expect(html.text).toContain('swagger-ui-bundle.js');
  const init = await appHttp.get('/api-docs/swagger-ui-init.js').expect(200);
  expect(init.text).toContain('"url": "./swagger.json"');
  expect(init.text).toContain('"validatorUrl": null');
  await appHttp.get('/api-docs/swagger-ui.css').expect(200);
  await appHttp
    .get('/api-docs/swagger.json')
    .expect('Content-Type', /json/)
    .expect(200, swagger);
});

test('documenta as 16 operações existentes com categorias e servidor da própria origem', () => {
  expect(swagger.openapi).toBe('3.0.3');
  expect(swagger.info).toMatchObject({
    title: 'JN Rações API',
    version: '1.0.0',
  });
  expect(swagger.servers).toEqual([expect.objectContaining({ url: '/' })]);
  expect(swagger.tags.map(({ name }) => name)).toEqual([
    'Produtos',
    'Clientes',
    'Vendas',
    'Sistema',
  ]);
  expect(
    Object.fromEntries(
      Object.entries(swagger.paths).map(([path, metodos]) => [
        path,
        Object.keys(metodos).sort(),
      ]),
    ),
  ).toEqual({
    '/api/produtos': ['get', 'post'],
    '/api/produtos/{id}': ['delete', 'get', 'put'],
    '/api/clientes': ['get', 'post'],
    '/api/clientes/{id}': ['delete', 'get', 'put'],
    '/api/clientes/{id}/vendas': ['get'],
    '/api/vendas': ['get', 'post'],
    '/api/vendas/{id}': ['get'],
    '/api/vendas/{id}/cancelar': ['patch'],
    '/health': ['get'],
  });
});

function resolverReferencia({ $ref }) {
  return $ref
    .slice(2)
    .split('/')
    .reduce((atual, chave) => atual?.[chave], swagger);
}

function verificarReferencias(valor) {
  if (valor === null || typeof valor !== 'object') return;
  if (valor.$ref) expect(resolverReferencia(valor)).toBeDefined();
  Object.values(valor).forEach(verificarReferencias);
}

test('resolve as referências e descreve respostas HTTP e parâmetros compatíveis', () => {
  verificarReferencias(swagger);
  for (const [rota, metodos] of Object.entries(swagger.paths)) {
    for (const operacao of Object.values(metodos)) {
      expect(operacao.summary).toBeTruthy();
      expect(operacao.description).toBeTruthy();
      if (rota.includes('{id}')) {
        expect(
          operacao.parameters.filter((parametro) => parametro.in === 'path'),
        ).toEqual([
          expect.objectContaining({
            in: 'path',
            name: 'id',
            required: true,
            schema: { type: 'string', format: 'uuid' },
          }),
        ]);
      }
      for (const [status, valor] of Object.entries(operacao.responses)) {
        const resposta = valor.$ref ? resolverReferencia(valor) : valor;
        if (status === '204') {
          expect(resposta).not.toHaveProperty('content');
        } else {
          expect(resposta.content[json]).toHaveProperty('schema');
          expect(
            resposta.content[json].example ?? resposta.content[json].examples,
          ).toBeDefined();
        }
      }
    }
  }
  expect(
    swagger.paths['/api/clientes/{id}/vendas'].get.responses,
  ).not.toHaveProperty('404');
});

test.each([
  ['/api/produtos', 'post', cadastroProduto],
  ['/api/produtos/{id}', 'put', atualizacaoProduto],
  ['/api/clientes', 'post', cadastroCliente],
  ['/api/clientes/{id}', 'put', atualizacaoCliente],
  ['/api/vendas', 'post', registroVenda],
])(
  'os exemplos de %s (%s) são aceitos pelo validador Zod',
  (rota, metodo, validador) => {
    const { schema, examples } =
      swagger.paths[rota][metodo].requestBody.content[json];
    expect(resolverReferencia(schema).additionalProperties).toBe(false);
    expect(Object.keys(resolverReferencia(schema).properties)).toEqual(
      Object.keys(validador.shape),
    );
    for (const { value } of Object.values(examples)) {
      expect(validador.safeParse(value).success).toBe(true);
    }
  },
);

test('representa as restrições de entrada e as três opções de desconto', () => {
  const {
    CadastroProduto,
    AtualizacaoProduto,
    CadastroCliente,
    AtualizacaoCliente,
    RegistroVenda,
    EstrategiaDesconto,
    DescontoPercentual,
  } = swagger.components.schemas;
  expect(CadastroProduto.properties.precoCentavos).toMatchObject({
    type: 'integer',
    minimum: 1,
    maximum: 2_147_483_647,
  });
  expect(CadastroProduto.required).not.toContain('quantidadeEmEstoque');
  expect(CadastroCliente.required).toEqual([
    'nome',
    'telefone',
    'email',
    'endereco',
  ]);
  expect(AtualizacaoProduto.minProperties).toBe(1);
  expect(AtualizacaoProduto.properties).not.toHaveProperty(
    'quantidadeEmEstoque',
  );
  expect(AtualizacaoCliente.minProperties).toBe(1);
  expect(RegistroVenda.required).toEqual(['clienteId', 'itens']);
  expect(RegistroVenda.properties.itens.minItems).toBe(1);
  expect(Object.keys(RegistroVenda.properties.itens.items.properties)).toEqual([
    'produtoId',
    'quantidade',
  ]);
  expect(EstrategiaDesconto.oneOf).toHaveLength(3);
  expect(EstrategiaDesconto.default).toEqual({ tipo: 'SEM_DESCONTO' });
  expect(DescontoPercentual.properties.percentual).toMatchObject({
    type: 'number',
    minimum: 0,
    maximum: 100,
  });
});

test.each([
  ['/api/produtos', filtrosProduto],
  ['/api/clientes', filtrosCliente],
  ['/api/vendas', filtrosVenda],
  ['/api/clientes/{id}/vendas', filtrosVendasDoCliente],
])(
  'documenta os filtros aceitos em %s com exemplos válidos',
  (rota, validador) => {
    const parametros = swagger.paths[rota].get.parameters.filter(
      ({ in: local }) => local === 'query',
    );
    expect(parametros.map(({ name }) => name).sort()).toEqual(
      Object.keys(validador.shape).sort(),
    );
    expect(
      parametros.every(
        ({ required, schema }) =>
          required === false && schema.type === 'string',
      ),
    ).toBe(true);
    const exemplos = Object.fromEntries(
      parametros.map(({ name, example }) => [name, example]),
    );
    expect(validador.safeParse(exemplos).success).toBe(true);
  },
);

test('publica o código comercial como string somente para leitura', () => {
  const { Produto, CadastroProduto, AtualizacaoProduto } =
    swagger.components.schemas;
  expect(Produto.required).toContain('codigo');
  expect(Produto.properties.codigo).toMatchObject({
    type: 'string',
    readOnly: true,
    example: '001',
  });
  expect(CadastroProduto.properties).not.toHaveProperty('codigo');
  expect(AtualizacaoProduto.properties).not.toHaveProperty('codigo');
});
