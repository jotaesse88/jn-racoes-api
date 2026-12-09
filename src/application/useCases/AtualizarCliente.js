const Cliente = require('../../domain/entities/Cliente');
const BuscarCliente = require('./BuscarCliente');
const verificarEmailDisponivel = require('./verificarEmailDisponivel');

class AtualizarCliente {
  constructor(clienteRepository) {
    this.clienteRepository = clienteRepository;
    this.buscarCliente = new BuscarCliente(clienteRepository);
  }

  async executar(id, dados) {
    const atual = await this.buscarCliente.executar(id);
    const {
      nome = atual.nome,
      telefone = atual.telefone,
      email = atual.email,
      endereco = atual.endereco,
    } = dados;
    const cliente = new Cliente({ ...atual, nome, telefone, email, endereco });
    if (cliente.email !== atual.email) {
      await verificarEmailDisponivel(this.clienteRepository, cliente.email);
    }
    return this.clienteRepository.atualizar(cliente);
  }
}

module.exports = AtualizarCliente;
