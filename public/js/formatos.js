const moeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});
const numero = new Intl.NumberFormat('pt-BR');
const dataHora = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export const LIMITE_INTEIRO = 2_147_483_647;
export const reais = (centavos) => moeda.format(centavos / 100);
export const quantidade = (valor) => numero.format(valor);
export const dataVenda = (valor) => dataHora.format(new Date(valor));
export const statusVenda = (status) =>
  status === 'CONCLUIDA' ? 'Concluída' : 'Cancelada';

export function lerReais(valor) {
  const texto = valor.trim().replace(/^R\$\s*/, '');
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(texto)) {
    throw new Error('Informe o preço em reais, por exemplo, 24,00.');
  }

  const [inteira, decimal = ''] = texto.split(',');
  const centavos = Number(inteira.replaceAll('.', '') + decimal.padEnd(2, '0'));
  if (
    !Number.isSafeInteger(centavos) ||
    centavos < 1 ||
    centavos > LIMITE_INTEIRO
  ) {
    throw new Error('Informe um preço entre R$ 0,01 e R$ 21.474.836,47.');
  }
  return centavos;
}

export function lerPercentual(valor) {
  const texto = valor.trim();
  const percentual = Number(texto.replace(',', '.'));
  if (
    !/^\d+(?:[,.]\d+)?$/.test(texto) ||
    !Number.isFinite(percentual) ||
    percentual > 100
  ) {
    throw new Error('Informe um percentual entre 0 e 100, por exemplo, 12,5.');
  }
  return percentual;
}

export function descontoPreview(subtotal, percentual) {
  // Prévia com a mesma precisão decimal da API. O resultado da venda vem do servidor.
  const [mantissa, expoente = '0'] = percentual.toString().split('e');
  const [inteira, fracao = ''] = mantissa.split('.');
  const divisor = 10n ** BigInt(fracao.length + 2 - Number(expoente));
  return Number(
    (BigInt(subtotal) * BigInt(inteira + fracao) + divisor / 2n) / divisor,
  );
}
