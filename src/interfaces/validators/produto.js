const { z } = require('zod');
const { texto, inteiro } = require('./campos');

const campos = {
  nome: texto,
  descricao: texto,
  categoria: texto,
  precoCentavos: inteiro.min(1),
};

const cadastroProduto = z.strictObject({
  ...campos,
  quantidadeEmEstoque: inteiro.min(0).optional(),
});
const atualizacaoProduto = z
  .strictObject(campos)
  .partial()
  .refine((dados) => Object.keys(dados).length > 0);

module.exports = { cadastroProduto, atualizacaoProduto };
