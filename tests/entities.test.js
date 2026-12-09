const Produto = require('../src/domain/entities/Produto');
const Cliente = require('../src/domain/entities/Cliente');
const { Venda, StatusVenda } = require('../src/domain/entities/Venda');
const ItemVenda = require('../src/domain/entities/ItemVenda');

const produto = {
  nome: 'Ração de teste',
  descricao: 'Produto fictício',
  categoria: 'Teste',
  precoCentavos: 1250,
};
const cliente = {
  nome: 'Cliente fictício',
  telefone: '00000000000',
  email: ' Teste@Example.com ',
  endereco: 'Endereço fictício',
};
const item = {
  vendaId: 'venda-teste',
  produtoId: 'produto-teste',
  quantidade: 2,
  precoUnitarioCentavos: 1250,
};

test('produto novo inicia com estoque zero e datas de criação e atualização iguais', () => {
  const novo = new Produto(produto);
  expect(novo.id).toEqual(expect.any(String));
  expect(novo.quantidadeEmEstoque).toBe(0);
  expect(novo.atualizadoEm).toEqual(novo.criadoEm);
});

test.each([
  { precoCentavos: 0 },
  { precoCentavos: 1.5 },
  { quantidadeEmEstoque: -1 },
])('produto rejeita valores inválidos: %j', (campos) => {
  expect(() => new Produto({ ...produto, ...campos })).toThrow(RangeError);
});

test('cliente normaliza o e-mail e rejeita dados inválidos', () => {
  expect(new Cliente(cliente).email).toBe('teste@example.com');
  expect(() => new Cliente({ ...cliente, email: 'inválido' })).toThrow(
    'E-mail inválido',
  );
  expect(() => new Cliente({ ...cliente, nome: ' ' })).toThrow(TypeError);
  expect(() => new Cliente({ ...cliente, criadoEm: new Date(NaN) })).toThrow(
    TypeError,
  );
});

test('venda calcula o total em centavos e aceita os dois status previstos', () => {
  const dados = { clienteId: 'cliente-teste', subtotalCentavos: 2500 };
  expect(new Venda(dados)).toMatchObject({
    status: StatusVenda.CONCLUIDA,
    totalCentavos: 2500,
  });
  expect(
    new Venda({
      ...dados,
      descontoCentavos: 125,
      status: StatusVenda.CANCELADA,
    }),
  ).toMatchObject({
    status: StatusVenda.CANCELADA,
    totalCentavos: 2375,
  });
  expect(() => new Venda({ ...dados, descontoCentavos: 2501 })).toThrow(
    RangeError,
  );
  expect(() => new Venda({ ...dados, status: 'PENDENTE' })).toThrow(TypeError);
});

test('item calcula seu subtotal com o preço unitário registrado e valida limites', () => {
  expect(new ItemVenda(item).subtotalCentavos).toBe(2500);
  expect(() => new ItemVenda({ ...item, quantidade: 0 })).toThrow(RangeError);
  expect(
    () => new ItemVenda({ ...item, precoUnitarioCentavos: 2_147_483_647 }),
  ).toThrow(RangeError);
});
