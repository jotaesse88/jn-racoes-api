const MAXIMO_INTEIRO = 2_147_483_647;

class ErroValidacao extends RangeError {}

function texto(valor, campo) {
  if (typeof valor !== 'string' || !valor.trim()) {
    throw new TypeError(`${campo} deve ser um texto não vazio.`);
  }
  return valor.trim();
}

function inteiro(valor, campo, minimo = 0) {
  if (!Number.isInteger(valor) || valor < minimo || valor > MAXIMO_INTEIRO) {
    throw new ErroValidacao(
      `${campo} deve ser um inteiro entre ${minimo} e ${MAXIMO_INTEIRO}.`,
    );
  }
  return valor;
}

function data(valor, campo) {
  if (!(valor instanceof Date) || Number.isNaN(valor.getTime())) {
    throw new TypeError(`${campo} deve ser uma data válida.`);
  }
  return new Date(valor.getTime());
}

module.exports = { texto, inteiro, data, ErroValidacao };
