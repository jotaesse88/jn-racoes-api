const ErroRepositorio = require('../../domain/repositories/ErroRepositorio');

async function verificarEmailDisponivel(clienteRepository, email) {
  if (await clienteRepository.buscarPorEmail(email)) {
    throw new ErroRepositorio(
      'DUPLICIDADE',
      'Já existe um cliente com esse e-mail.',
    );
  }
}

module.exports = verificarEmailDisponivel;
