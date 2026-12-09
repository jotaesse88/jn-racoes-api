const { Router } = require('express');
const validar = require('../middlewares/validar');
const { paramsId } = require('../validators/campos');
const {
  cadastroProduto,
  atualizacaoProduto,
} = require('../validators/produto');
const {
  cadastroCliente,
  atualizacaoCliente,
} = require('../validators/cliente');
const { registroVenda } = require('../validators/venda');

function criarRotasApi({ produto, cliente, venda }) {
  const rotas = Router();
  const semEntrada = validar();
  const comId = validar({ params: paramsId });

  rotas.get('/produtos', semEntrada, produto.listar);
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

  rotas.get('/clientes', semEntrada, cliente.listar);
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
  rotas.get('/clientes/:id/vendas', comId, venda.consultarPorCliente);

  rotas.get('/vendas', semEntrada, venda.listar);
  rotas.get('/vendas/:id', comId, venda.buscar);
  rotas.post('/vendas', validar({ body: registroVenda }), venda.registrar);
  rotas.patch('/vendas/:id/cancelar', comId, venda.cancelar);

  return rotas;
}

module.exports = criarRotasApi;
