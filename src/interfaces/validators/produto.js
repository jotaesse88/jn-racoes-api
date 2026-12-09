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

const filtrosProduto = z.strictObject({
  nome: texto.optional(),
  codigo: z
    .string()
    .regex(/^\d{1,10}$/)
    .transform(Number)
    .pipe(inteiro.min(1))
    .optional(),
  categoria: texto.optional(),
  estoqueBaixo: z
    .enum(['true', 'false'])
    .transform((valor) => valor === 'true')
    .optional(),
});

module.exports = { cadastroProduto, atualizacaoProduto, filtrosProduto };
