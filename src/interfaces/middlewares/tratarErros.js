const { ZodError } = require('zod');
const { ErroValidacao } = require('../../domain/entities/validacao');
const ErroRepositorio = require('../../domain/repositories/ErroRepositorio');

const errosHttp = {
  DADOS_INVALIDOS: [
    400,
    'Confira os dados informados. Algum campo está faltando ou tem um valor inválido.',
  ],
  JSON_MALFORMADO: [
    400,
    'Não foi possível ler os dados enviados. Verifique se o formato JSON está correto.',
  ],
  NAO_ENCONTRADO: [
    404,
    'Não encontramos o cadastro ou a venda solicitada. Confira o identificador.',
  ],
  ROTA_NAO_ENCONTRADA: [
    404,
    'Este endereço não existe na API. Confira o caminho informado.',
  ],
  ESTOQUE_INSUFICIENTE: [
    409,
    'Não há unidades suficientes em estoque para completar a venda.',
  ],
  DUPLICIDADE: [
    409,
    'Já existe um cadastro com esses dados. Para clientes, use um e-mail diferente.',
  ],
  INTEGRIDADE: [
    409,
    'Não foi possível concluir a operação porque este registro está ligado a outros cadastros ou vendas.',
  ],
  LIMITE_ESTOQUE: [
    409,
    'Esse ajuste deixaria o estoque acima do limite permitido.',
  ],
  CONFLITO_STATUS: [
    409,
    'A venda já foi cancelada ou seu status mudou. Consulte a venda antes de tentar novamente.',
  ],
  CONFLITO_CONCORRENCIA: [
    409,
    'Outra alteração aconteceu ao mesmo tempo. Atualize os dados e tente novamente.',
  ],
  ERRO_INTERNO: [
    500,
    'Ocorreu um problema no sistema. Tente novamente mais tarde.',
  ],
};

const errosCorpo = new Set([
  'charset.unsupported',
  'encoding.unsupported',
  'entity.too.large',
  'request.aborted',
  'request.size.invalid',
]);

function responderErro(res, codigo) {
  const [status, mensagem] = errosHttp[codigo];
  return res.status(status).json({ codigo, mensagem });
}

function rotaInexistente(_req, res) {
  return responderErro(res, 'ROTA_NAO_ENCONTRADA');
}

function tratarErros(erro, _req, res, next) {
  if (res.headersSent) return next(erro);

  if (erro.type === 'entity.parse.failed') {
    return responderErro(res, 'JSON_MALFORMADO');
  }

  if (
    erro instanceof ZodError ||
    erro instanceof ErroValidacao ||
    errosCorpo.has(erro.type) ||
    (erro instanceof URIError && erro.status === 400)
  ) {
    return responderErro(res, 'DADOS_INVALIDOS');
  }

  if (
    erro instanceof ErroRepositorio &&
    Object.hasOwn(errosHttp, erro.codigo)
  ) {
    return responderErro(res, erro.codigo);
  }

  return responderErro(res, 'ERRO_INTERNO');
}

module.exports = { rotaInexistente, tratarErros, errosHttp };
