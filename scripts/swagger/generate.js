const { writeFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const prettier = require('prettier');
const autogen = require('swagger-autogen');
const { schemas } = require('./schemas');
const { operacoes, respostas } = require('./operacoes');

const gerar = autogen({
  openapi: '3.0.3',
  language: 'pt-BR',
  autoHeaders: false,
  autoQuery: false,
  autoBody: false,
  autoResponse: false,
  writeOutputFile: false,
});

async function executar() {
  const arquivo = resolve(__dirname, '../../swagger.json');
  const resultado = await gerar(
    '../../swagger.json',
    [
      '../../src/interfaces/routes/api.js',
      '../../src/interfaces/routes/sistema.js',
    ],
    {
      info: {
        title: 'JN Rações API',
        version: '1.0.0',
        description:
          'API RESTful para gerenciamento de estoque e vendas de uma loja de rações. Os valores monetários são expressos em centavos inteiros de real. Os filtros disponíveis nas listagens podem ser combinados.',
      },
      servers: [
        {
          url: '/',
          description:
            'Mesmo servidor da documentação. Localmente, a porta padrão é 3000.',
        },
      ],
      tags: ['Produtos', 'Clientes', 'Vendas', 'Sistema'].map((name) => ({
        name,
      })),
    },
  );
  if (!resultado?.success)
    throw new Error('O Swagger Autogen não conseguiu identificar as rotas.');

  // O Autogen identifica as rotas do Express. O contrato explícito descreve os
  // validadores e as respostas que ficam fora dos handlers de rota.
  const pendentes = new Set(
    Object.entries(operacoes).flatMap(([rota, metodos]) =>
      Object.keys(metodos).map((metodo) => `${metodo} ${rota}`),
    ),
  );
  const paths = {};
  for (const [caminho, metodos] of Object.entries(resultado.data.paths)) {
    const rota = caminho === '/health' ? caminho : `/api${caminho}`;
    paths[rota] = {};
    for (const metodo of Object.keys(metodos)) {
      const chave = `${metodo} ${rota}`;
      if (!pendentes.delete(chave))
        throw new Error(`Rota sem documentação: ${chave}`);
      paths[rota][metodo] = operacoes[rota][metodo];
    }
  }
  if (pendentes.size)
    throw new Error(
      `Rotas documentadas sem implementação: ${[...pendentes].join(', ')}`,
    );

  const { openapi, info, servers, tags } = resultado.data;
  const documento = {
    openapi,
    info,
    servers,
    tags,
    paths,
    components: { schemas, responses: respostas },
  };
  const configuracao = await prettier.resolveConfig(arquivo);
  const json = await prettier.format(JSON.stringify(documento), {
    ...configuracao,
    filepath: arquivo,
  });
  await writeFile(arquivo, json, 'utf8');
  console.log('swagger.json gerado.');
}

executar().catch((erro) => {
  console.error(erro);
  process.exitCode = 1;
});
