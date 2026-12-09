class ErroRepositorio extends Error {
  constructor(codigo, mensagem, opcoes) {
    super(mensagem, opcoes);
    this.name = 'ErroRepositorio';
    this.codigo = codigo;
  }
}

module.exports = ErroRepositorio;
