/**
 * @typedef {import('../entities/Cliente')} Cliente
 *
 * @typedef {object} ClienteRepository
 * @property {(cliente: Cliente) => Promise<Cliente>} criar
 * @property {() => Promise<Cliente[]>} listar
 * @property {(id: string) => Promise<Cliente|null>} buscarPorId
 * @property {(email: string) => Promise<Cliente|null>} buscarPorEmail
 * @property {(cliente: Cliente) => Promise<Cliente>} atualizar
 * @property {(id: string) => Promise<void>} excluir
 */

module.exports = {};
