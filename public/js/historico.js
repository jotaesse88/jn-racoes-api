import { api, caminho } from './api.js';
import { dataVenda, reais, quantidade, statusVenda } from './formatos.js';
import {
  $,
  aviso,
  botao,
  carregar,
  confirmar,
  etiqueta,
  mensagem,
  no,
  ocupado,
  opcoes,
  tabela,
  valores,
  aplicarFiltros,
} from './ui.js';

const formulario = $('#filtros-vendas');
const lista = $('#lista-vendas');
const dialogo = $('#detalhes');
const conteudo = $('.detalhes-conteudo', dialogo);

const porId = (registros) =>
  new Map(registros.map((registro) => [registro.id, registro]));

export function rotuloStatus(status) {
  return etiqueta(statusVenda(status), status === 'CANCELADA' ? 'neutra' : '');
}

export function tabelaVendas(registros, clientes, abrir = mostrarVenda) {
  return tabela(
    'Vendas registradas',
    ['Data (UTC)', 'Cliente', 'Status', 'Valor', 'Ações'],
    registros.map(({ venda }) => [
      dataVenda(venda.dataVenda),
      clientes.get(venda.clienteId)?.nome ?? 'Cliente indisponível',
      rotuloStatus(venda.status),
      reais(venda.totalCentavos),
      botao('Ver detalhes', () => abrir(venda.id)),
    ]),
    'Nenhuma venda encontrada.',
  );
}

export function carregarHistorico() {
  const filtros = valores(formulario);
  return carregar(
    lista,
    () => {
      if (
        filtros.dataInicio &&
        filtros.dataFim &&
        filtros.dataInicio > filtros.dataFim
      ) {
        throw new Error(
          'A data inicial deve ser igual ou anterior à data final.',
        );
      }
      return Promise.all([api('vendas', { filtros }), api('clientes')]);
    },
    ([registros, clientes]) => {
      opcoes(
        formulario.elements.clienteId,
        clientes,
        'Todos os clientes',
        (cliente) => cliente.nome,
      );
      return tabelaVendas(registros, porId(clientes));
    },
  );
}

function abrirDetalhes(titulo) {
  $('#detalhes-titulo').textContent = titulo;
  conteudo.replaceChildren();
  if (!dialogo.open) dialogo.showModal();
}

export function mostrarHistoricoCliente(cliente) {
  abrirDetalhes('Histórico de ' + cliente.nome);
  carregar(
    conteudo,
    () => api(`${caminho('clientes', cliente.id)}/vendas`),
    (registros) =>
      tabelaVendas(registros, porId([cliente]), (id) =>
        mostrarVenda(id, () => mostrarHistoricoCliente(cliente)),
      ),
  );
}

export function mostrarVenda(id, voltar) {
  abrirDetalhes('Detalhes da venda');
  carregar(
    conteudo,
    () =>
      Promise.all([
        api(caminho('vendas', id)),
        api('produtos'),
        api('clientes'),
      ]),
    ([registro, produtos, clientes]) =>
      detalhesVenda(registro, porId(produtos), porId(clientes), voltar),
  );
}

export function detalhesVenda(
  { venda, itens },
  produtos,
  clientes,
  voltar,
  permiteCancelar = true,
) {
  const bloco = no('div', '', 'pilha');
  const cliente = clientes.get(venda.clienteId);
  const identificacao = no('p', cliente ? cliente.nome + ' · ' : '');
  identificacao.append(
    dataVenda(venda.dataVenda),
    ' (UTC) ',
    rotuloStatus(venda.status),
  );
  bloco.append(
    identificacao,
    tabela(
      'Itens da venda',
      ['Produto', 'Quantidade', 'Preço unitário', 'Subtotal'],
      itens.map((item) => [
        produtos.get(item.produtoId)?.nome ?? 'Produto do histórico',
        quantidade(item.quantidade),
        reais(item.precoUnitarioCentavos),
        reais(item.subtotalCentavos),
      ]),
      'Nenhum item registrado.',
    ),
  );
  const totais = no('dl', '', 'totais');
  for (const [rotulo, valor] of [
    ['Subtotal', venda.subtotalCentavos],
    ['Desconto', venda.descontoCentavos],
    ['Total', venda.totalCentavos],
  ]) {
    const linha = no('div');
    linha.append(no('dt', rotulo), no('dd', reais(valor)));
    totais.append(linha);
  }
  bloco.append(totais);
  const acoes = no('div', '', 'dialogo-acoes');
  if (voltar) acoes.append(botao('Voltar ao histórico', voltar));

  if (permiteCancelar && venda.status === 'CONCLUIDA') {
    const controle = botao(
      'Cancelar venda',
      () =>
        ocupado(controle, async () => {
          if (
            !(await confirmar(
              'Cancelar venda',
              'Confirma o cancelamento e a devolução das quantidades ao estoque? A venda continuará no histórico.',
            ))
          )
            return;
          try {
            const resultado = await api(
              `${caminho('vendas', venda.id)}/cancelar`,
              { metodo: 'PATCH' },
            );
            const detalhes = detalhesVenda(
              resultado,
              produtos,
              clientes,
              voltar,
            );
            detalhes.prepend(
              mensagem('Venda cancelada. O estoque foi restaurado.'),
            );
            conteudo.replaceChildren(detalhes);
            aviso('Venda cancelada. O estoque foi restaurado.');
            carregarHistorico();
          } catch (erro) {
            bloco.prepend(mensagem(erro.message, true));
          }
        }),
      'perigo',
    );
    acoes.append(controle);
  }

  if (acoes.childElementCount) bloco.append(acoes);
  return bloco;
}

aplicarFiltros(formulario, carregarHistorico);
