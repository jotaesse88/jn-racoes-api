const Cliente = require('../src/domain/entities/Cliente');
const Produto = require('../src/domain/entities/Produto');
const RegistrarVenda = require('../src/application/useCases/RegistrarVenda');

test('rejeita a venda quando a quantidade solicitada excede o estoque', async () => {
  const cliente = new Cliente({
    nome: 'Cliente de teste',
    telefone: '00000000000',
    email: 'cliente@example.com',
    endereco: 'Endereço de teste',
  });
  const produto = new Produto({
    nome: 'Ração',
    descricao: 'Produto de teste',
    categoria: 'Rações',
    precoCentavos: 500,
    quantidadeEmEstoque: 2,
  });
  const clienteRepository = {
    buscarPorId: jest.fn().mockResolvedValue(cliente),
  };
  const produtoRepository = {
    buscarPorId: jest.fn().mockResolvedValue(produto),
  };
  const vendaRepository = { registrar: jest.fn().mockResolvedValue({}) };
  const registrarVenda = new RegistrarVenda({
    clienteRepository,
    produtoRepository,
    vendaRepository,
  });

  await expect(
    registrarVenda.executar({
      clienteId: cliente.id,
      itens: [{ produtoId: produto.id, quantidade: 3 }],
    }),
  ).rejects.toMatchObject({ codigo: 'ESTOQUE_INSUFICIENTE' });

  expect(vendaRepository.registrar).not.toHaveBeenCalled();
});
