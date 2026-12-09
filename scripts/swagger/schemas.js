const { z } = require('zod');
const {
  cadastroProduto,
  atualizacaoProduto,
  filtrosProduto,
} = require('../../src/interfaces/validators/produto');
const {
  cadastroCliente,
  atualizacaoCliente,
  filtrosCliente,
} = require('../../src/interfaces/validators/cliente');
const {
  registroVenda,
  filtrosVenda,
  filtrosVendasDoCliente,
} = require('../../src/interfaces/validators/venda');

const referencia = (nome) => ({ $ref: `#/components/schemas/${nome}` });
const lista = (nome) => ({ type: 'array', items: referencia(nome) });
const objeto = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const entrada = (schema) =>
  z.toJSONSchema(schema, { io: 'input', target: 'openapi-3.0' });

const uuid = { type: 'string', format: 'uuid' };
const codigo = {
  type: 'string',
  pattern: '^\\d{3,10}$',
  readOnly: true,
  description:
    'Código comercial único e permanente. Gerado automaticamente e exibido com, no mínimo, três dígitos.',
  example: '001',
};
const data = { type: 'string', format: 'date-time' };
const texto = { type: 'string', minLength: 1 };
const centavos = {
  type: 'integer',
  format: 'int32',
  minimum: 0,
  maximum: 2_147_483_647,
  description: 'Valor em centavos inteiros de real.',
};

const cadastroProdutoSchema = entrada(cadastroProduto);
cadastroProdutoSchema.properties.precoCentavos.description =
  centavos.description;
cadastroProdutoSchema.properties.quantidadeEmEstoque.default = 0;
const atualizacaoProdutoSchema = entrada(atualizacaoProduto);
atualizacaoProdutoSchema.properties.precoCentavos.description =
  centavos.description;

const cadastroClienteSchema = entrada(cadastroCliente);
cadastroClienteSchema.properties.email.format = 'email';
const atualizacaoClienteSchema = entrada(atualizacaoCliente);
atualizacaoClienteSchema.properties.email.format = 'email';

const registroVendaSchema = entrada(registroVenda);
const itemEntrada = registroVendaSchema.properties.itens.items;
itemEntrada.properties.produtoId = uuid;
const { default: descontoPadrao, oneOf: estrategias } =
  registroVendaSchema.properties.desconto;
const [semDesconto, percentual, porQuantidade] = estrategias;

const schemas = {
  Produto: objeto({
    id: uuid,
    codigo,
    ...cadastroProdutoSchema.properties,
    criadoEm: data,
    atualizadoEm: data,
  }),
  CadastroProduto: cadastroProdutoSchema,
  AtualizacaoProduto: { ...atualizacaoProdutoSchema, minProperties: 1 },
  Cliente: objeto({
    id: uuid,
    ...cadastroClienteSchema.properties,
    criadoEm: data,
  }),
  CadastroCliente: cadastroClienteSchema,
  AtualizacaoCliente: { ...atualizacaoClienteSchema, minProperties: 1 },
  Venda: objeto({
    id: uuid,
    clienteId: uuid,
    subtotalCentavos: centavos,
    descontoCentavos: centavos,
    totalCentavos: centavos,
    status: { type: 'string', enum: ['CONCLUIDA', 'CANCELADA'] },
    dataVenda: data,
  }),
  ItemVenda: objeto({
    id: uuid,
    vendaId: uuid,
    ...itemEntrada.properties,
    precoUnitarioCentavos: {
      ...centavos,
      minimum: 1,
      description: 'Preço histórico de uma unidade em centavos.',
    },
    subtotalCentavos: { ...centavos, minimum: 1 },
  }),
  VendaComItens: objeto({
    venda: referencia('Venda'),
    itens: lista('ItemVenda'),
  }),
  RegistroVenda: {
    ...registroVendaSchema,
    properties: {
      ...registroVendaSchema.properties,
      clienteId: uuid,
      desconto: referencia('EstrategiaDesconto'),
    },
  },
  EstrategiaDesconto: {
    description: 'Escolha uma das estratégias. A omissão usa SEM_DESCONTO.',
    default: descontoPadrao,
    oneOf: ['SemDesconto', 'DescontoPercentual', 'DescontoPorQuantidade'].map(
      referencia,
    ),
  },
  SemDesconto: {
    ...semDesconto,
    description: 'Desconto de 0% sobre o subtotal.',
  },
  DescontoPercentual: {
    ...percentual,
    description:
      'Percentual numérico de 0 a 100, inclusive. O desconto é arredondado ao centavo mais próximo, com empates para cima.',
  },
  DescontoPorQuantidade: {
    ...porQuantidade,
    description:
      'Aplica 5% sobre o subtotal quando a soma das quantidades atingir pelo menos 10 unidades, com o mesmo arredondamento em centavos.',
  },
  Erro: objeto({ codigo: texto, mensagem: texto }),
  Saude: objeto({ status: { type: 'string', enum: ['ok'] } }),
};

const consultas = {
  produtos: entrada(filtrosProduto).properties,
  clientes: entrada(filtrosCliente).properties,
  vendas: { ...entrada(filtrosVenda).properties, clienteId: uuid },
  vendasDoCliente: entrada(filtrosVendasDoCliente).properties,
};

module.exports = { schemas, referencia, lista, uuid, consultas };
