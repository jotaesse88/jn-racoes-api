const { referencia, lista, uuid, consultas } = require('./schemas');
const exemplos = require('./exemplos');
const { errosHttp } = require('../../src/interfaces/middlewares/tratarErros');

const json = (schema, example) => ({ 'application/json': { schema, example } });
const resposta = (description, schema, example) => ({
  description,
  content: json(schema, example),
});
const exemplo = (summary, value) => ({ summary, value });
const jsonComExemplos = (schema, examples) => ({
  'application/json': { schema, examples },
});

function erro(description, ...codigos) {
  return {
    description,
    content: jsonComExemplos(
      referencia('Erro'),
      Object.fromEntries(
        codigos.map((codigo) => {
          const [, mensagem] = errosHttp[codigo];
          return [codigo, exemplo(mensagem, { codigo, mensagem })];
        }),
      ),
    ),
  };
}

const respostas = {
  EntradaInvalida: erro(
    'Dados inválidos ou JSON malformado.',
    'DADOS_INVALIDOS',
    'JSON_MALFORMADO',
  ),
  RegistroAusente: erro('O registro informado não existe.', 'NAO_ENCONTRADO'),
  FalhaInterna: erro('Falha interna inesperada.', 'ERRO_INTERNO'),
  ExclusaoConcluida: {
    description: 'Exclusão concluída. A resposta não contém corpo.',
  },
};
const referenciaResposta = (nome) => ({
  $ref: `#/components/responses/${nome}`,
});
const ausente = referenciaResposta('RegistroAusente');
const semConteudo = referenciaResposta('ExclusaoConcluida');

function criado(schema, example, location) {
  return {
    ...resposta('Recurso criado.', referencia(schema), example),
    headers: {
      Location: {
        description: 'Rota do recurso criado.',
        schema: { type: 'string' },
        example: location,
      },
    },
  };
}

function corpo(nome, description, examples) {
  return {
    required: true,
    description,
    content: jsonComExemplos(referencia(nome), examples),
  };
}

function operacao(
  tag,
  summary,
  description,
  responses,
  { id, requestBody, query = [] } = {},
) {
  const parameters = id
    ? [
        { name: 'id', in: 'path', required: true, schema: uuid, ...id },
        ...query,
      ]
    : query;
  return {
    tags: [tag],
    summary,
    description,
    ...(parameters.length > 0 && { parameters }),
    ...(requestBody && { requestBody }),
    responses: {
      ...responses,
      400: referenciaResposta('EntradaInvalida'),
      500: referenciaResposta('FalhaInterna'),
    },
  };
}

const [produto] = exemplos.produtos;
const { cliente, vendas } = exemplos;
const { registro } = vendas.porQuantidade;
const produtoId = { description: 'UUID do produto.', example: produto.id };
const clienteId = { description: 'UUID do cliente.', example: cliente.id };
const vendaId = { description: 'UUID da venda.', example: registro.venda.id };

function parametrosConsulta(schemas, campos) {
  return Object.entries(campos).map(([name, [description, example]]) => ({
    name,
    in: 'query',
    required: false,
    schema: schemas[name],
    description,
    example,
  }));
}

const consultaProdutos = parametrosConsulta(consultas.produtos, {
  nome: ['Trecho do nome, com ou sem maiúsculas e acentos.', 'silagem'],
  codigo: [
    'Código comercial exato, entre 1 e 2147483647, com ou sem zeros à esquerda.',
    '001',
  ],
  categoria: ['Categoria exata, com ou sem maiúsculas e acentos.', 'racoes'],
  estoqueBaixo: [
    'Use true para até cinco unidades e false para mais de cinco.',
    'true',
  ],
});
const consultaClientes = parametrosConsulta(consultas.clientes, {
  nome: ['Trecho do nome, com ou sem maiúsculas e acentos.', 'fazenda'],
  telefone: [
    'Trecho dos dígitos do telefone. Pontuação e espaços são ignorados.',
    '0000',
  ],
  email: ['Trecho do e-mail, com ou sem maiúsculas.', 'example.com'],
});
const periodo = {
  status: ['Status atual da venda.', 'CONCLUIDA'],
  dataInicio: ['Data inicial inclusiva (AAAA-MM-DD, UTC).', '2026-12-01'],
  dataFim: ['Data final inclusiva (AAAA-MM-DD, UTC).', '2026-12-31'],
};
const consultaVendas = parametrosConsulta(consultas.vendas, {
  ...periodo,
  clienteId: ['UUID do cliente que realizou a compra.', cliente.id],
});
const consultaVendasDoCliente = parametrosConsulta(
  consultas.vendasDoCliente,
  periodo,
);

const cadastroProdutos = Object.fromEntries(
  exemplos.cadastroProdutos.map((dados, indice) => [
    ['silagem', 'feno', 'farelo', 'racaoEquinos'][indice],
    exemplo(dados.nome, dados),
  ]),
);
const pedidos = Object.fromEntries(
  Object.entries(vendas).map(([tipo, dados]) => [
    tipo,
    exemplo(dados.resumo, dados.pedido),
  ]),
);
const resultados = Object.fromEntries(
  Object.entries(vendas).map(([tipo, dados]) => [
    tipo,
    exemplo(dados.resumo, dados.registro),
  ]),
);
const vendaCriada = criado(
  'VendaComItens',
  registro,
  `/api/vendas/${registro.venda.id}`,
);
vendaCriada.content = jsonComExemplos(referencia('VendaComItens'), resultados);

const operacoes = {
  '/api/produtos': {
    get: operacao(
      'Produtos',
      'Listar produtos',
      'Retorna produtos cadastrados. Os filtros informados são combinados e a lista pode estar vazia.',
      {
        200: resposta(
          'Produtos cadastrados.',
          lista('Produto'),
          exemplos.produtos,
        ),
      },
      { query: consultaProdutos },
    ),
    post: operacao(
      'Produtos',
      'Cadastrar produto',
      'Cria um produto com preço em centavos e código comercial automático. O estoque inicial é opcional e começa em zero quando omitido.',
      {
        201: criado('Produto', produto, `/api/produtos/${produto.id}`),
      },
      {
        requestBody: corpo(
          'CadastroProduto',
          'Dados do produto e estoque inicial opcional.',
          cadastroProdutos,
        ),
      },
    ),
  },
  '/api/produtos/{id}': {
    get: operacao(
      'Produtos',
      'Buscar produto',
      'Retorna o cadastro e o saldo atual de estoque do produto indicado.',
      {
        200: resposta('Produto encontrado.', referencia('Produto'), produto),
        404: ausente,
      },
      { id: produtoId },
    ),
    put: operacao(
      'Produtos',
      'Atualizar produto',
      'Atualiza um ou mais campos cadastrais. Alterar o preço não modifica valores históricos de vendas. O estoque é preservado.',
      {
        200: resposta('Produto atualizado.', referencia('Produto'), {
          ...produto,
          ...exemplos.atualizacaoProduto,
        }),
        404: ausente,
      },
      {
        id: produtoId,
        requestBody: corpo(
          'AtualizacaoProduto',
          'Informe pelo menos um campo cadastral. O saldo de estoque não é editável nesta operação.',
          {
            preco: exemplo(
              'Atualizar somente o preço',
              exemplos.atualizacaoProduto,
            ),
          },
        ),
      },
    ),
    delete: operacao(
      'Produtos',
      'Excluir produto',
      'Exclui um produto que não esteja vinculado a vendas. Vendas canceladas também protegem o histórico.',
      {
        204: semConteudo,
        404: ausente,
        409: erro(
          'Produto vinculado ao histórico ou escrita concorrente.',
          'INTEGRIDADE',
          'CONFLITO_CONCORRENCIA',
        ),
      },
      { id: produtoId },
    ),
  },
  '/api/clientes': {
    get: operacao(
      'Clientes',
      'Listar clientes',
      'Retorna clientes cadastrados. Os filtros informados são combinados e a lista pode estar vazia.',
      {
        200: resposta('Clientes cadastrados.', lista('Cliente'), [cliente]),
      },
      { query: consultaClientes },
    ),
    post: operacao(
      'Clientes',
      'Cadastrar cliente',
      'Cria um cliente com e-mail único. A API remove espaços nas extremidades e converte o e-mail para minúsculas.',
      {
        201: criado('Cliente', cliente, `/api/clientes/${cliente.id}`),
        409: erro('E-mail já cadastrado.', 'DUPLICIDADE'),
      },
      {
        requestBody: corpo(
          'CadastroCliente',
          'Nome, telefone, e-mail e endereço.',
          {
            fazenda: exemplo(
              'Cadastro de uma fazenda fictícia',
              exemplos.cadastroCliente,
            ),
          },
        ),
      },
    ),
  },
  '/api/clientes/{id}': {
    get: operacao(
      'Clientes',
      'Buscar cliente',
      'Retorna os dados cadastrais do cliente indicado pelo UUID.',
      {
        200: resposta('Cliente encontrado.', referencia('Cliente'), cliente),
        404: ausente,
      },
      { id: clienteId },
    ),
    put: operacao(
      'Clientes',
      'Atualizar cliente',
      'Atualiza um ou mais campos do cadastro. Um novo e-mail deve estar disponível.',
      {
        200: resposta('Cliente atualizado.', referencia('Cliente'), {
          ...cliente,
          ...exemplos.atualizacaoCliente,
        }),
        404: ausente,
        409: erro(
          'E-mail já cadastrado ou escrita concorrente.',
          'DUPLICIDADE',
          'CONFLITO_CONCORRENCIA',
        ),
      },
      {
        id: clienteId,
        requestBody: corpo(
          'AtualizacaoCliente',
          'Informe pelo menos um campo cadastral.',
          {
            endereco: exemplo(
              'Atualizar somente o endereço',
              exemplos.atualizacaoCliente,
            ),
          },
        ),
      },
    ),
    delete: operacao(
      'Clientes',
      'Excluir cliente',
      'Exclui um cliente que não possua histórico de vendas, inclusive canceladas.',
      {
        204: semConteudo,
        404: ausente,
        409: erro(
          'Cliente com vendas no histórico ou escrita concorrente.',
          'INTEGRIDADE',
          'CONFLITO_CONCORRENCIA',
        ),
      },
      { id: clienteId },
    ),
  },
  '/api/clientes/{id}/vendas': {
    get: operacao(
      'Clientes',
      'Consultar vendas de um cliente',
      'Retorna as vendas e seus itens, com filtros opcionais de status e período. Um UUID válido sem histórico retorna uma lista vazia, mesmo que o cliente não exista.',
      {
        200: resposta('Vendas do cliente.', lista('VendaComItens'), [registro]),
      },
      { id: clienteId, query: consultaVendasDoCliente },
    ),
  },
  '/api/vendas': {
    get: operacao(
      'Vendas',
      'Listar vendas',
      'Lista vendas com seus itens históricos, da mais recente à mais antiga. Combine filtros de status, cliente e datas inclusivas. A data inicial deve ser igual ou anterior à final.',
      {
        200: resposta('Vendas registradas.', lista('VendaComItens'), [
          registro,
        ]),
      },
      { query: consultaVendas },
    ),
    post: operacao(
      'Vendas',
      'Registrar venda',
      'Registra a venda e baixa o estoque na mesma transação. Os preços unitários vêm do cadastro e são preservados nos itens. A API calcula subtotal, desconto e total em centavos inteiros. Cada produto aparece uma única vez no pedido. Se faltar estoque, a gravação é recusada.',
      {
        201: vendaCriada,
        404: ausente,
        409: erro(
          'Estoque insuficiente, conflito de integridade ou escrita concorrente.',
          'ESTOQUE_INSUFICIENTE',
          'INTEGRIDADE',
          'CONFLITO_CONCORRENCIA',
        ),
      },
      {
        requestBody: corpo(
          'RegistroVenda',
          'Informe o UUID do cliente e ao menos um item com UUID do produto e quantidade positiva. Para testar, cadastre antes o cliente e os produtos e substitua os UUIDs de exemplo pelos retornados. Preços e totais são calculados pela API.',
          pedidos,
        ),
      },
    ),
  },
  '/api/vendas/{id}': {
    get: operacao(
      'Vendas',
      'Buscar venda',
      'Retorna a venda e seus itens com quantidades, preços e totais históricos.',
      {
        200: resposta(
          'Venda encontrada.',
          referencia('VendaComItens'),
          registro,
        ),
        404: ausente,
      },
      { id: vendaId },
    ),
  },
  '/api/vendas/{id}/cancelar': {
    patch: operacao(
      'Vendas',
      'Cancelar venda',
      'Altera o status de CONCLUIDA para CANCELADA e devolve o estoque em uma única transação. O histórico e os valores originais permanecem disponíveis. Uma segunda tentativa é rejeitada.',
      {
        200: resposta('Venda cancelada.', referencia('VendaComItens'), {
          ...registro,
          venda: { ...registro.venda, status: 'CANCELADA' },
        }),
        404: ausente,
        409: erro(
          'Venda já cancelada, limite de estoque ou escrita concorrente.',
          'CONFLITO_STATUS',
          'LIMITE_ESTOQUE',
          'CONFLITO_CONCORRENCIA',
        ),
      },
      { id: vendaId },
    ),
  },
  '/health': {
    get: operacao(
      'Sistema',
      'Verificar saúde',
      'Informa se o processo HTTP está respondendo. Esta rota não consulta o banco de dados.',
      {
        200: resposta('Processo HTTP respondendo.', referencia('Saude'), {
          status: 'ok',
        }),
      },
    ),
  },
};

module.exports = { operacoes, respostas };
