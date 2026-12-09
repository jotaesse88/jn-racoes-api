/**
 * @typedef {import('../entities/Venda').Venda} Venda
 * @typedef {import('../entities/ItemVenda')} ItemVenda
 * @typedef {{venda: Venda, itens: ItemVenda[]}} VendaComItens
 * @typedef {'CONCLUIDA'|'CANCELADA'} Status
 * @typedef {{produtoId: string, variacao: number}} AjusteEstoque
 * @typedef {{statusEsperado?: Status, ajustesEstoque?: AjusteEstoque[]}} OpcoesStatus
 *
 * @typedef {object} VendaRepository
 * @property {(venda: Venda, itens: ItemVenda[], ajustesEstoque?: AjusteEstoque[]) => Promise<VendaComItens>} registrar
 * @property {() => Promise<VendaComItens[]>} listar
 * @property {(id: string) => Promise<VendaComItens|null>} buscarPorId
 * @property {(clienteId: string) => Promise<VendaComItens[]>} consultarPorCliente
 * @property {(id: string, status: Status, opcoes?: OpcoesStatus) => Promise<VendaComItens>} atualizarStatus
 */

module.exports = {};
