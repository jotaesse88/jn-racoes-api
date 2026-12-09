const ListarProdutos = require('./application/useCases/ListarProdutos');
const BuscarProduto = require('./application/useCases/BuscarProduto');
const CadastrarProduto = require('./application/useCases/CadastrarProduto');
const AtualizarProduto = require('./application/useCases/AtualizarProduto');
const ExcluirProduto = require('./application/useCases/ExcluirProduto');
const ListarClientes = require('./application/useCases/ListarClientes');
const BuscarCliente = require('./application/useCases/BuscarCliente');
const CadastrarCliente = require('./application/useCases/CadastrarCliente');
const AtualizarCliente = require('./application/useCases/AtualizarCliente');
const ExcluirCliente = require('./application/useCases/ExcluirCliente');
const ListarVendas = require('./application/useCases/ListarVendas');
const BuscarVenda = require('./application/useCases/BuscarVenda');
const CancelarVenda = require('./application/useCases/CancelarVenda');
const ConsultarVendasPorCliente = require('./application/useCases/ConsultarVendasPorCliente');
const RegistrarVenda = require('./application/useCases/RegistrarVenda');
const DescontoPercentual = require('./domain/strategies/DescontoPercentual');
const DescontoPorQuantidade = require('./domain/strategies/DescontoPorQuantidade');
const SemDesconto = require('./domain/strategies/SemDesconto');
const PrismaProdutoRepository = require('./infrastructure/repositories/PrismaProdutoRepository');
const PrismaClienteRepository = require('./infrastructure/repositories/PrismaClienteRepository');
const PrismaVendaRepository = require('./infrastructure/repositories/PrismaVendaRepository');
const ProdutoController = require('./interfaces/controllers/ProdutoController');
const ClienteController = require('./interfaces/controllers/ClienteController');
const VendaController = require('./interfaces/controllers/VendaController');

const estrategias = {
  SEM_DESCONTO: () => new SemDesconto(),
  PERCENTUAL: ({ percentual }) => new DescontoPercentual(percentual),
  POR_QUANTIDADE: () => new DescontoPorQuantidade(),
};

function comporControllers() {
  const produtoRepository = new PrismaProdutoRepository();
  const clienteRepository = new PrismaClienteRepository();
  const vendaRepository = new PrismaVendaRepository();

  return {
    produto: new ProdutoController({
      listar: new ListarProdutos(produtoRepository),
      buscar: new BuscarProduto(produtoRepository),
      cadastrar: new CadastrarProduto(produtoRepository),
      atualizar: new AtualizarProduto(produtoRepository),
      excluir: new ExcluirProduto(produtoRepository),
    }),
    cliente: new ClienteController({
      listar: new ListarClientes(clienteRepository),
      buscar: new BuscarCliente(clienteRepository),
      cadastrar: new CadastrarCliente(clienteRepository),
      atualizar: new AtualizarCliente(clienteRepository),
      excluir: new ExcluirCliente(clienteRepository),
    }),
    venda: new VendaController({
      listar: new ListarVendas(vendaRepository),
      buscar: new BuscarVenda(vendaRepository),
      cancelar: new CancelarVenda(vendaRepository),
      consultarPorCliente: new ConsultarVendasPorCliente(vendaRepository),
      criarRegistro: (desconto) =>
        new RegistrarVenda({
          produtoRepository,
          clienteRepository,
          vendaRepository,
          estrategiaDesconto: estrategias[desconto.tipo](desconto),
        }),
    }),
  };
}

module.exports = comporControllers;
