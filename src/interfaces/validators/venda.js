const { z } = require('zod');
const { id, inteiro } = require('./campos');
const { StatusVenda } = require('../../domain/entities/Venda');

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

const periodo = {
  status: z.enum(StatusVenda).optional(),
  dataInicio: z.iso
    .date()
    .transform((valor) => new Date(`${valor}T00:00:00.000Z`))
    .optional(),
  dataFim: z.iso
    .date()
    .transform((valor) => new Date(`${valor}T23:59:59.999Z`))
    .optional(),
};

const periodoValido = ({ dataInicio, dataFim }) =>
  !dataInicio || !dataFim || dataInicio <= dataFim;

const filtrosVenda = z
  .strictObject({ ...periodo, clienteId: id.optional() })
  .refine(periodoValido);
const filtrosVendasDoCliente = z.strictObject(periodo).refine(periodoValido);

module.exports = { registroVenda, filtrosVenda, filtrosVendasDoCliente };
