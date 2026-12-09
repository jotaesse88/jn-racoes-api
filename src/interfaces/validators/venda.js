const { z } = require('zod');
const { id, inteiro } = require('./campos');

const desconto = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('SEM_DESCONTO') }),
  z.strictObject({
    tipo: z.literal('PERCENTUAL'),
    percentual: z.number().min(0).max(100),
  }),
  z.strictObject({ tipo: z.literal('POR_QUANTIDADE') }),
]);

const registroVenda = z.strictObject({
  clienteId: id,
  itens: z
    .array(
      z.strictObject({
        produtoId: id,
        quantidade: inteiro.min(1),
      }),
    )
    .min(1),
  desconto: desconto.default({ tipo: 'SEM_DESCONTO' }),
});

module.exports = { registroVenda };
