import { api } from './api.js';
import { dataVenda, quantidade, reais } from './formatos.js';
import { rotuloStatus } from './historico.js';
import { $, etiqueta, icone, mensagem, no, tabela } from './ui.js';

const estado = $('#estado-painel');
const recentes = $('#vendas-recentes');
const alertas = $('#alertas-estoque');
let carregamento;

function listaAlertas(produtos) {
  if (!produtos.length) return mensagem('Nenhum produto com estoque baixo.');
  const lista = no('ul', '', 'alertas');
  for (const produto of produtos.slice(0, 5)) {
    const item = no('li');
    const selo = no('div', '', 'selo');
    selo.append(icone('alerta'));
    const descricao = no('div');
    descricao.append(
      no('strong', produto.nome),
      no('small', produto.codigo + ' · ' + produto.categoria),
    );
    const saldo = produto.quantidadeEmEstoque;
    item.append(
      selo,
      descricao,
      etiqueta(
        `${quantidade(saldo)} ${saldo === 1 ? 'unidade' : 'unidades'}`,
        'alerta',
      ),
    );
    lista.append(item);
  }
  return lista;
}

export async function carregarDashboard() {
  const atual = Symbol();
  carregamento = atual;
  $('#indicadores').setAttribute('aria-busy', 'true');
  for (const valor of document.querySelectorAll('[data-indicador]'))
    valor.textContent = '—';
  estado.hidden = false;
  estado.classList.remove('erro');
  estado.textContent = 'Carregando indicadores…';
  $('#contagem-estoque').hidden = true;
  recentes.replaceChildren(mensagem('Carregando vendas…'));
  alertas.replaceChildren(mensagem('Carregando estoque…'));
  try {
    const [produtos, clientes, registros] = await Promise.all([
      api('produtos'),
      api('clientes'),
      api('vendas'),
    ]);
    if (carregamento !== atual) return;
    const concluidas = registros.filter(
      ({ venda }) => venda.status === 'CONCLUIDA',
    );
    const baixos = produtos
      .filter((produto) => produto.quantidadeEmEstoque <= 5)
      .sort((a, b) => a.quantidadeEmEstoque - b.quantidadeEmEstoque);
    const nomes = new Map(
      clientes.map((cliente) => [cliente.id, cliente.nome]),
    );
    const dados = {
      produtos: quantidade(produtos.length),
      clientes: quantidade(clientes.length),
      vendas: quantidade(concluidas.length),
      valor: reais(
        concluidas.reduce((total, { venda }) => total + venda.totalCentavos, 0),
      ),
    };
    for (const [chave, valor] of Object.entries(dados)) {
      $(`[data-indicador="${chave}"]`).textContent = valor;
    }
    const contador = $('#contagem-estoque');
    contador.textContent = quantidade(baixos.length);
    contador.hidden = false;
    recentes.replaceChildren(
      tabela(
        'Vendas recentes',
        ['Data (UTC)', 'Cliente', 'Status', 'Valor'],
        registros
          .slice(0, 5)
          .map(({ venda }) => [
            dataVenda(venda.dataVenda),
            nomes.get(venda.clienteId) ?? 'Cliente indisponível',
            rotuloStatus(venda.status),
            reais(venda.totalCentavos),
          ]),
        'Nenhuma venda registrada.',
      ),
    );
    alertas.replaceChildren(listaAlertas(baixos));
    estado.hidden = true;
  } catch (erro) {
    if (carregamento !== atual) return;
    estado.classList.add('erro');
    estado.textContent = erro.message;
    recentes.replaceChildren(mensagem('Vendas indisponíveis no momento.'));
    alertas.replaceChildren(mensagem('Estoque indisponível no momento.'));
  } finally {
    if (carregamento === atual) $('#indicadores').removeAttribute('aria-busy');
  }
}
