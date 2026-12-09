/**
 * @typedef {object} ContextoDesconto
 * @property {number} subtotalCentavos Subtotal inteiro e não negativo.
 * @property {ReadonlyArray<import('../entities/ItemVenda')>} itens Itens da venda.
 *
 * @typedef {object} EstrategiaDesconto
 * @property {(contexto: ContextoDesconto) => number} calcular Retorna o desconto em centavos inteiros, entre zero e o subtotal.
 */

module.exports = {};
