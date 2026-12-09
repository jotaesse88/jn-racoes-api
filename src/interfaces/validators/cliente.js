const { z } = require('zod');
const { texto } = require('./campos');

const cadastroCliente = z.strictObject({
  nome: texto,
  telefone: texto,
  email: z.string().trim().pipe(z.email()),
  endereco: texto,
});
const atualizacaoCliente = cadastroCliente
  .partial()
  .refine((dados) => Object.keys(dados).length > 0);

const filtrosCliente = z.strictObject({
  nome: texto.optional(),
  telefone: texto
    .regex(/^[+\d().\s-]+$/)
    .regex(/\d/)
    .optional(),
  email: texto.optional(),
});

module.exports = { cadastroCliente, atualizacaoCliente, filtrosCliente };
