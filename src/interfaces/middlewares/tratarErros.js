const { ZodError } = require('zod');
const { ErroValidacao } = require('../../domain/entities/validacao');
const ErroRepositorio = require('../../domain/repositories/ErroRepositorio');

const errosRepositorio = new Map([
  ['NAO_ENCONTRADO', [404, 'Registro não encontrado.']],
  ['ESTOQUE_INSUFICIENTE', [409, 'Estoque insuficiente.']],
  ['DUPLICIDADE', [409, 'Já existe um registro com os mesmos dados únicos.']],
  [
    'INTEGRIDADE',
    [409, 'A operação conflita com os vínculos ou restrições do registro.'],
  ],
  ['LIMITE_ESTOQUE', [409, 'O ajuste excede o limite de estoque.']],
  [
    'CONFLITO_STATUS',
    [409, 'A operação é incompatível com o estado da venda.'],
  ],
  [
    'CONFLITO_CONCORRENCIA',
    [409, 'Outra operação concorreu pela mesma escrita.'],
  ],
]);

const errosCorpo = new Set([
  'charset.unsupported',
  'encoding.unsupported',
  'entity.too.large',
  'request.aborted',
  'request.size.invalid',
]);

function rotaInexistente(_req, res) {
  res
    .status(404)
    .json({ codigo: 'ROTA_NAO_ENCONTRADA', mensagem: 'Rota não encontrada.' });
}

function tratarErros(erro, _req, res, next) {
  if (res.headersSent) return next(erro);

  if (erro.type === 'entity.parse.failed') {
    return res.status(400).json({
      codigo: 'JSON_MALFORMADO',
      mensagem: 'O corpo deve conter JSON válido.',
    });
  }

  if (
    erro instanceof ZodError ||
    erro instanceof ErroValidacao ||
    errosCorpo.has(erro.type) ||
    (erro instanceof URIError && erro.status === 400)
  ) {
    return res.status(400).json({
      codigo: 'DADOS_INVALIDOS',
      mensagem: 'Dados da requisição inválidos.',
    });
  }

  if (erro instanceof ErroRepositorio && errosRepositorio.has(erro.codigo)) {
    const [status, mensagem] = errosRepositorio.get(erro.codigo);
    return res.status(status).json({ codigo: erro.codigo, mensagem });
  }

  return res
    .status(500)
    .json({ codigo: 'ERRO_INTERNO', mensagem: 'Erro interno inesperado.' });
}

module.exports = { rotaInexistente, tratarErros };
