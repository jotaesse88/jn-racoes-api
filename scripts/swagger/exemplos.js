const data = '2026-12-01T12:00:00.000Z';
const produtos = [
  [
    'd03a1842-3a1f-468f-8790-b58e3a1f2c11',
    'Silagem de milho',
    'Silagem para alimentação de bovinos.',
    'Silagem',
    1250,
    40,
  ],
  [
    'd03a1842-3a1f-468f-8790-b58e3a1f2c12',
    'Feno',
    'Fardo de feno para suplementação.',
    'Volumosos',
    1890,
    30,
  ],
  [
    'd03a1842-3a1f-468f-8790-b58e3a1f2c13',
    'Farelo de trigo',
    'Farelo de trigo para suplementação.',
    'Farelos',
    2300,
    20,
  ],
  [
    'd03a1842-3a1f-468f-8790-b58e3a1f2c14',
    'Ração para equinos',
    'Ração peletizada para equinos adultos.',
    'Rações',
    4950,
    15,
  ],
].map(
  (
    [id, nome, descricao, categoria, precoCentavos, quantidadeEmEstoque],
    indice,
  ) => ({
    id,
    codigo: String(indice + 1).padStart(3, '0'),
    nome,
    descricao,
    categoria,
    precoCentavos,
    quantidadeEmEstoque,
    criadoEm: data,
    atualizadoEm: data,
  }),
);

const cadastroProdutos = produtos.map(
  ({ nome, descricao, categoria, precoCentavos, quantidadeEmEstoque }) => ({
    nome,
    descricao,
    categoria,
    precoCentavos,
    quantidadeEmEstoque,
  }),
);
const atualizacaoProduto = { precoCentavos: 1300 };
const cadastroCliente = {
  nome: 'Fazenda Exemplo',
  telefone: '00000000000',
  email: 'fazenda@example.com',
  endereco: 'Estrada Rural Fictícia, 10',
};
const cliente = {
  id: 'ba58059d-d1a0-416e-947c-e9e4872117a5',
  ...cadastroCliente,
  criadoEm: data,
};
const atualizacaoCliente = { endereco: 'Estrada Rural Fictícia, 25' };

const vendaId = '2addab2f-ec5d-46ff-80a6-ae75a419add1';
const itens = [
  { produtoId: produtos[0].id, quantidade: 6 },
  { produtoId: produtos[1].id, quantidade: 4 },
];
const pedido = { clienteId: cliente.id, itens };
const descontos = {
  porQuantidade: {
    resumo: '5% por quantidade',
    desconto: { tipo: 'POR_QUANTIDADE' },
    descontoCentavos: 753,
  },
  percentual: {
    resumo: 'Percentual de 12,5%',
    desconto: { tipo: 'PERCENTUAL', percentual: 12.5 },
    descontoCentavos: 1883,
  },
  semDesconto: {
    resumo: 'Sem desconto',
    desconto: { tipo: 'SEM_DESCONTO' },
    descontoCentavos: 0,
  },
};

function pedidosEResultados() {
  const itensVenda = itens.map((item, indice) => {
    const precoUnitarioCentavos = produtos[indice].precoCentavos;
    return {
      id: `d3aa5799-6b21-4787-b421-3353c18beb0${indice + 1}`,
      vendaId,
      ...item,
      precoUnitarioCentavos,
      subtotalCentavos: item.quantidade * precoUnitarioCentavos,
    };
  });
  const subtotalCentavos = itensVenda.reduce(
    (total, item) => total + item.subtotalCentavos,
    0,
  );

  return Object.fromEntries(
    Object.entries(descontos).map(
      ([chave, { resumo, desconto, descontoCentavos }]) => [
        chave,
        {
          resumo,
          pedido: { ...pedido, desconto },
          registro: {
            venda: {
              id: vendaId,
              clienteId: cliente.id,
              subtotalCentavos,
              descontoCentavos,
              totalCentavos: subtotalCentavos - descontoCentavos,
              status: 'CONCLUIDA',
              dataVenda: data,
            },
            itens: itensVenda,
          },
        },
      ],
    ),
  );
}

module.exports = {
  produtos,
  cadastroProdutos,
  atualizacaoProduto,
  cliente,
  cadastroCliente,
  atualizacaoCliente,
  vendas: pedidosEResultados(),
};
