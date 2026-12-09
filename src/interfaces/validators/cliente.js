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

module.exports = { cadastroCliente, atualizacaoCliente };
