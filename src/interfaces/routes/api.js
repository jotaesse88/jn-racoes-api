const { Router } = require('express');
const validar = require('../middlewares/validar');
const { paramsId } = require('../validators/campos');
const {
  cadastroProduto,
  atualizacaoProduto,
  filtrosProduto,
} = require('../validators/produto');
const {
  cadastroCliente,
  atualizacaoCliente,
  filtrosCliente,
} = require('../validators/cliente');
const {
  registroVenda,
  filtrosVenda,
  filtrosVendasDoCliente,
} = require('../validators/venda');

function criarRotasApi({ produto, cliente, venda }) {
  const rotas = Router();
  const comId = validar({ params: paramsId });

  rotas.get('/produtos', validar({ query: filtrosProduto }), produto.listar);
  rotas.get('/produtos/:id', comId, produto.buscar);
  rotas.post(
    '/produtos',
    validar({ body: cadastroProduto }),
    produto.cadastrar,
  );
  rotas.put(
    '/produtos/:id',
    validar({ params: paramsId, body: atualizacaoProduto }),
    produto.atualizar,
  );
  rotas.delete('/produtos/:id', comId, produto.excluir);

  rotas.get('/clientes', validar({ query: filtrosCliente }), cliente.listar);
  rotas.get('/clientes/:id', comId, cliente.buscar);
  rotas.post(
    '/clientes',
    validar({ body: cadastroCliente }),
    cliente.cadastrar,
  );
  rotas.put(
    '/clientes/:id',
    validar({ params: paramsId, body: atualizacaoCliente }),
    cliente.atualizar,
  );
  rotas.delete('/clientes/:id', comId, cliente.excluir);
  rotas.get(
    '/clientes/:id/vendas',
    validar({ params: paramsId, query: filtrosVendasDoCliente }),
    venda.consultarPorCliente,
  );

  rotas.get('/vendas', validar({ query: filtrosVenda }), venda.listar);
  rotas.get('/vendas/:id', comId, venda.buscar);
  rotas.post('/vendas', validar({ body: registroVenda }), venda.registrar);
  rotas.patch('/vendas/:id/cancelar', comId, venda.cancelar);

  return rotas;
}

module.exports = criarRotasApi;
