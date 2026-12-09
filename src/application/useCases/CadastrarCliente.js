const Cliente = require('../../domain/entities/Cliente');
const verificarEmailDisponivel = require('./verificarEmailDisponivel');

class CadastrarCliente {
  constructor(clienteRepository) {
    this.clienteRepository = clienteRepository;
  }

  async executar({ nome, telefone, email, endereco }) {
    const cliente = new Cliente({ nome, telefone, email, endereco });
    await verificarEmailDisponivel(this.clienteRepository, cliente.email);
    return this.clienteRepository.criar(cliente);
  }
}

module.exports = CadastrarCliente;
