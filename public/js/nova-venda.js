import { api } from './api.js';
import {
  descontoPreview,
  lerPercentual,
  LIMITE_INTEIRO,
  quantidade,
  reais,
} from './formatos.js';
import { detalhesVenda } from './historico.js';
import {
  $,
  aviso,
  botao,
  mensagem,
  no,
  ocupado,
  opcoes,
  tabela,
  valores,
} from './ui.js';

const busca = $('#buscar-itens');
const itemForm = $('#adicionar-item');
const checkout = $('#confirmar-venda');
const selectProduto = itemForm.elements.produto;
const selectCliente = checkout.elements.clienteId;
const infoProduto = $('#produto-info');
const confirmarVenda = $('button[type=submit]', checkout);
const adicionar = $('button[type=submit]', itemForm);
const compr = $('#comprovante');

let catalogo = new Map();
let clientes = new Map();
let buscaAtual;
let buscaClientesAtual;
let enviando = false;
const carrinho = new Map();

function produtoSelecionado() {
  return catalogo.get(selectProduto.value);
}

function mostrarProduto() {
  const produto = produtoSelecionado();
  if (!produto) return;
  infoProduto.textContent = `${reais(produto.precoCentavos)} por unidade · ${quantidade(produto.quantidadeEmEstoque)} em estoque`;
  const campo = itemForm.elements.quantidade;
  campo.max = produto.quantidadeEmEstoque || 1;
  adicionar.disabled = enviando || produto.quantidadeEmEstoque === 0;
}

async function buscarProdutos() {
  const atual = Symbol();
  buscaAtual = atual;
  const { termo } = valores(busca);
  const filtros = termo
    ? { [/^\d+$/.test(termo) ? 'codigo' : 'nome']: termo }
    : {};
  infoProduto.textContent = 'Carregando produtos…';
  selectProduto.disabled = true;
  adicionar.disabled = true;
  try {
    const produtos = await api('produtos', { filtros });
    if (buscaAtual !== atual) return;
    catalogo = new Map(produtos.map((produto) => [produto.id, produto]));
    opcoes(
      selectProduto,
      produtos,
      'Selecione um produto',
      (produto) => `${produto.codigo} · ${produto.nome}`,
    );
    if (!selectProduto.value && produtos.length === 1)
      selectProduto.value = produtos[0].id;
    infoProduto.textContent = produtos.length
      ? 'Selecione um produto para consultar preço e estoque.'
      : 'Nenhum produto encontrado.';
  } catch (erro) {
    if (buscaAtual !== atual) return;
    catalogo.clear();
    opcoes(selectProduto, [], 'Selecione um produto', () => '');
    infoProduto.textContent = erro.message;
  } finally {
    if (buscaAtual === atual) {
      selectProduto.disabled = false;
      mostrarProduto();
    }
  }
}

function tipoDesconto() {
  const { desconto, percentual } = valores(checkout);
  return desconto === 'PERCENTUAL'
    ? { tipo: desconto, percentual: lerPercentual(percentual) }
    : { tipo: desconto };
}

function totais() {
  const itens = [...carrinho.values()];
  const subtotal = itens.reduce(
    (total, item) => total + item.produto.precoCentavos * item.quantidade,
    0,
  );
  if (!Number.isSafeInteger(subtotal) || subtotal > LIMITE_INTEIRO) return null;
  try {
    const desconto = tipoDesconto();
    const unidades = itens.reduce((total, item) => total + item.quantidade, 0);
    const percentual =
      desconto.tipo === 'POR_QUANTIDADE' && unidades >= 10
        ? 5
        : (desconto.percentual ?? 0);
    const valor = descontoPreview(subtotal, percentual);
    return { subtotal, desconto: valor, total: subtotal - valor };
  } catch {
    return null;
  }
}

function atualizarResumo() {
  const desconto = checkout.elements.desconto.value;
  const percentual = desconto === 'PERCENTUAL';
  const campo = checkout.elements.percentual;
  $('#campo-percentual').hidden = !percentual;
  campo.required = percentual;
  $('#ajuda-desconto').hidden = desconto !== 'POR_QUANTIDADE';
  const prev = totais();
  for (const nome of ['subtotal', 'desconto', 'total']) {
    $(`#previa-${nome}`).textContent = prev ? reais(prev[nome]) : '—';
  }
  confirmarVenda.disabled =
    enviando || carrinho.size === 0 || !selectCliente.value;
}

function renderizarCarrinho() {
  const itens = [...carrinho.values()];
  const linhas = itens.map(({ produto, quantidade: unidades }) => {
    const remover = botao('Remover', () => {
      if (enviando) return;
      carrinho.delete(produto.id);
      renderizarCarrinho();
    });
    remover.setAttribute('aria-label', 'Remover ' + produto.nome);
    remover.disabled = enviando;
    return [
      produto.nome,
      quantidade(unidades),
      reais(produto.precoCentavos),
      reais(produto.precoCentavos * unidades),
      remover,
    ];
  });
  $('#carrinho').replaceChildren(
    tabela(
      'Itens do carrinho',
      ['Produto', 'Quantidade', 'Preço unitário', 'Subtotal', 'Ações'],
      linhas,
      'O carrinho está vazio. Adicione um produto para começar.',
    ),
  );
  atualizarResumo();
}

export async function carregarNovaVenda() {
  const atual = Symbol();
  buscaClientesAtual = atual;
  selectCliente.setAttribute('aria-busy', 'true');
  selectCliente.disabled = true;
  if (!clientes.size)
    opcoes(selectCliente, [], 'Carregando clientes…', () => '');
  const catalogoCarregando = buscarProdutos();
  try {
    const registros = await api('clientes');
    if (buscaClientesAtual !== atual) return;
    clientes = new Map(registros.map((cliente) => [cliente.id, cliente]));
    opcoes(
      selectCliente,
      registros,
      registros.length ? 'Selecione um cliente' : 'Nenhum cliente cadastrado',
      (cliente) => cliente.nome,
    );
  } catch (erro) {
    if (buscaClientesAtual !== atual) return;
    clientes.clear();
    opcoes(
      selectCliente,
      [],
      'Não foi possível carregar os clientes',
      () => '',
    );
    aviso(erro.message, true);
  } finally {
    if (buscaClientesAtual === atual) {
      selectCliente.disabled = false;
      selectCliente.removeAttribute('aria-busy');
      renderizarCarrinho();
    }
  }
  await catalogoCarregando;
}

busca.addEventListener('submit', (evento) => {
  evento.preventDefault();
  buscarProdutos();
});

selectProduto.addEventListener('change', () => {
  adicionar.disabled = true;
  infoProduto.textContent =
    'Selecione um produto para consultar preço e estoque.';
  mostrarProduto();
});

itemForm.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const produto = produtoSelecionado();
  if (!produto || enviando) return;
  const campo = itemForm.elements.quantidade;
  const unidades = campo.valueAsNumber;
  const total = unidades + (carrinho.get(produto.id)?.quantidade ?? 0);
  if (
    !Number.isInteger(unidades) ||
    unidades < 1 ||
    total > produto.quantidadeEmEstoque
  ) {
    aviso('A quantidade no carrinho ultrapassa o estoque disponível.', true);
    return;
  }
  carrinho.set(produto.id, { produto, quantidade: total });
  compr.hidden = true;
  campo.value = '1';
  aviso('');
  renderizarCarrinho();
});

checkout.addEventListener('input', atualizarResumo);
checkout.addEventListener('change', atualizarResumo);
checkout.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  await ocupado(confirmarVenda, async () => {
    enviando = true;
    confirmarVenda.textContent = 'Registrando…';
    renderizarCarrinho();
    mostrarProduto();
    try {
      const desconto = tipoDesconto();
      if (!totais())
        throw new Error(
          'O valor da venda ultrapassa o limite permitido. Reduza as quantidades.',
        );
      const produtos = new Map(
        [...carrinho].map(([id, item]) => [id, item.produto]),
      );
      const resultado = await api('vendas', {
        metodo: 'POST',
        dados: {
          clienteId: selectCliente.value,
          desconto,
          itens: [...carrinho].map(([produtoId, { quantidade }]) => ({
            produtoId,
            quantidade,
          })),
        },
      });
      carrinho.clear();
      checkout.reset();
      const titulo = no('header', '', 'painel-titulo');
      titulo.append(no('h2', 'Venda registrada'));
      const conteudo = no('div', '', 'detalhes-conteudo');
      conteudo.append(
        detalhesVenda(resultado, produtos, clientes, null, false),
      );
      compr.replaceChildren(titulo, conteudo);
      compr.hidden = false;
      aviso('Venda registrada e estoque atualizado.', false, {
        href: '#historico',
        texto: 'Ver histórico',
      });
      buscarProdutos();
    } catch (erro) {
      aviso(erro.message, true);
      infoProduto.replaceChildren(mensagem(erro.message, true));
    } finally {
      confirmarVenda.textContent = 'Confirmar venda';
      enviando = false;
    }
  });
  renderizarCarrinho();
  mostrarProduto();
});
