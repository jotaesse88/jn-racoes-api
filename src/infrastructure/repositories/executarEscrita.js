const ErroRepositorio = require('../../domain/repositories/ErroRepositorio');

const erros = {
  P2002: ['DUPLICIDADE', 'Já existe um registro com os mesmos dados únicos.'],
  P2003: ['INTEGRIDADE', 'A operação viola um relacionamento obrigatório.'],
  P2004: ['INTEGRIDADE', 'A operação viola uma restrição do banco de dados.'],
  P2025: ['NAO_ENCONTRADO', 'Registro não encontrado.'],
  P2034: [
    'CONFLITO_CONCORRENCIA',
    'Outra operação concorreu pela mesma escrita.',
  ],
};

async function executarEscrita(operacao) {
  try {
    return await operacao();
  } catch (erro) {
    if (!Object.hasOwn(erros, erro?.code)) throw erro;

    const [codigo, mensagem] = erros[erro.code];
    throw new ErroRepositorio(codigo, mensagem, { cause: erro });
  }
}

module.exports = executarEscrita;
