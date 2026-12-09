const { randomUUID } = require('node:crypto');
const { texto, data } = require('./validacao');

class Cliente {
  constructor({
    id = randomUUID(),
    nome,
    telefone,
    email,
    endereco,
    criadoEm = new Date(),
  }) {
    this.id = texto(id, 'ID do cliente');
    this.nome = texto(nome, 'Nome');
    this.telefone = texto(telefone, 'Telefone');
    this.email = texto(email, 'E-mail').toLowerCase();
    this.endereco = texto(endereco, 'Endereço');
    this.criadoEm = data(criadoEm, 'Data de criação');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email)) {
      throw new TypeError('E-mail inválido.');
    }

    Object.freeze(this);
  }
}

module.exports = Cliente;
