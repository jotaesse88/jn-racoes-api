const ErroRepositorio = require('../../domain/repositories/ErroRepositorio');
const { inteiro, texto } = require('../../domain/entities/validacao');

const MAXIMO_ESTOQUE = 2_147_483_647;

async function ajustarEstoque(prisma, produtoId, variacao) {
  const id = texto(produtoId, 'ID do produto');
  if (!Number.isInteger(variacao)) {
    throw new TypeError('A variação de estoque deve ser um número inteiro.');
  }
  inteiro(Math.abs(variacao), 'Magnitude da variação de estoque');

  const [produto] = await prisma.produto.updateManyAndReturn({
    where: {
      id,
      quantidadeEmEstoque:
        variacao < 0 ? { gte: -variacao } : { lte: MAXIMO_ESTOQUE - variacao },
    },
    data: { quantidadeEmEstoque: { increment: variacao } },
    select: { quantidadeEmEstoque: true },
  });
  if (produto) return produto.quantidadeEmEstoque;

  const existe = await prisma.produto.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existe) {
    throw new ErroRepositorio('NAO_ENCONTRADO', 'Produto não encontrado.');
  }
  if (variacao < 0) {
    throw new ErroRepositorio(
      'ESTOQUE_INSUFICIENTE',
      'Estoque insuficiente para a baixa.',
    );
  }
  throw new ErroRepositorio(
    'LIMITE_ESTOQUE',
    'O ajuste excede o limite de estoque.',
  );
}

module.exports = ajustarEstoque;
