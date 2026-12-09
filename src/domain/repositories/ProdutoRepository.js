/**
 * @typedef {import('../entities/Produto')} Produto
 * @typedef {{nome?: string, codigo?: number, categoria?: string, estoqueBaixo?: boolean}} FiltrosProduto
 *
 * @typedef {object} ProdutoRepository
 * @property {(produto: Produto) => Promise<Produto>} criar
 * @property {(filtros?: FiltrosProduto) => Promise<Produto[]>} listar
 * @property {(id: string) => Promise<Produto|null>} buscarPorId
 * @property {(produto: Produto) => Promise<Produto>} atualizar Atualiza os dados cadastrais.
 * @property {(id: string) => Promise<void>} excluir
 * @property {(id: string) => Promise<number|null>} consultarEstoque
 * @property {(id: string, variacao: number) => Promise<number>} atualizarEstoque Aplica uma variação inteira e retorna o saldo.
 */

module.exports = {};
