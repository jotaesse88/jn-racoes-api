class DescontoPercentual {
  constructor(percentual) {
    if (!Number.isFinite(percentual) || percentual < 0 || percentual > 100) {
      throw new RangeError('O percentual deve estar entre 0 e 100.');
    }

    // Converte o percentual decimal em uma fração para arredondar empates sem erro binário.
    const [mantissa, expoente = '0'] = percentual.toString().split('e');
    const [inteira, fracionaria = ''] = mantissa.split('.');
    this.numerador = BigInt(inteira + fracionaria);
    this.denominador = 10n ** BigInt(fracionaria.length + 2 - Number(expoente));
    Object.freeze(this);
  }

  calcular({ subtotalCentavos }) {
    const numerador = BigInt(subtotalCentavos) * this.numerador;
    return Number((numerador + this.denominador / 2n) / this.denominador);
  }
}

module.exports = DescontoPercentual;
