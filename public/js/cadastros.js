import { api, caminho } from './api.js';
import { reais, lerReais, quantidade, LIMITE_INTEIRO } from './formatos.js';
import { mostrarHistoricoCliente } from './historico.js';
import {
  $,
  aplicarFiltros,
  aviso,
  botao,
  carregar,
  confirmar,
  etiqueta,
  no,
  ocupado,
  tabela,
  valores,
} from './ui.js';

const editor = $('#editor');
const formularioEditor = $('form', editor);
const erroEditor = $('.erro-formulario', editor);
const filtrosProdutos = $('#filtros-produtos');
const filtrosEstoque = $('#filtros-estoque');
const filtrosClientes = $('#filtros-clientes');

for (const form of [filtrosProdutos, filtrosEstoque]) {
  form.append($('#filtros-catalogo').content.cloneNode(true));
}

function dadosProduto(formulario, editando) {
  const { preco, quantidadeEmEstoque, ...dados } = valores(formulario);
  dados.precoCentavos = lerReais(preco);
  if (!editando) {
    const estoque = Number(quantidadeEmEstoque);
    if (!Number.isInteger(estoque) || estoque < 0 || estoque > LIMITE_INTEIRO) {
      throw new Error(
        'Informe um estoque inicial inteiro e maior ou igual a zero.',
      );
    }
    dados.quantidadeEmEstoque = estoque;
  }
  return dados;
}

function abrirEditor({ recurso, tipo, registro, extrair, atualizar }) {
  const editando = Boolean(registro);
  $('#editor-titulo').textContent =
    `${editando ? 'Editar' : 'Cadastrar'} ${tipo}`;
  $('.campos', editor).replaceChildren(
    $(`#campos-${tipo}`).content.cloneNode(true),
  );
  erroEditor.hidden = true;
  if (editando) {
    for (const [nome, valor] of Object.entries(registro)) {
      const controle = formularioEditor.elements.namedItem(nome);
      if (controle) controle.value = valor;
    }
    if (tipo === 'produto') {
      formularioEditor.elements.preco.value = reais(registro.precoCentavos);
      $('[data-estoque-inicial]', editor).remove();
    }
  }
  const salvar = $('button[type=submit]', formularioEditor);
  formularioEditor.onsubmit = (evento) => {
    evento.preventDefault();
    ocupado(salvar, async () => {
      erroEditor.hidden = true;
      const fechar = [...editor.querySelectorAll('.fechar')];
      fechar.forEach((controle) => {
        controle.disabled = true;
      });
      try {
        const dados = extrair(formularioEditor, editando);
        if (Object.values(dados).includes(''))
          throw new Error('Preencha todos os campos do cadastro.');
        await api(editando ? caminho(recurso, registro.id) : recurso, {
          metodo: editando ? 'PUT' : 'POST',
          dados,
        });
        editor.close();
        aviso(
          editando
            ? 'Cadastro atualizado com sucesso.'
            : 'Cadastro criado com sucesso.',
        );
        atualizar();
      } catch (erro) {
        erroEditor.textContent = erro.message;
        erroEditor.hidden = false;
      } finally {
        fechar.forEach((controle) => {
          controle.disabled = false;
        });
      }
    });
  };
  editor.showModal();
}

function excluir(recurso, tipo, registro, atualizar) {
  const controle = botao(
    'Excluir',
    () =>
      ocupado(controle, async () => {
        if (
          !(await confirmar(
            `Excluir ${tipo}`,
            `Confirma a exclusão de “${registro.nome}”?`,
          ))
        )
          return;
        try {
          await api(caminho(recurso, registro.id), { metodo: 'DELETE' });
          aviso('Cadastro excluído com sucesso.');
          atualizar();
        } catch (erro) {
          aviso(erro.message, true);
        }
      }),
    'discreto acao-perigo',
  );
  return controle;
}

export function rotuloEstoque(estoque) {
  if (estoque === 0) return etiqueta('Sem estoque', 'alerta');
  return estoque <= 5
    ? etiqueta('Estoque baixo', 'alerta')
    : etiqueta('Regular');
}

function editarProduto(registro) {
  abrirEditor({
    recurso: 'produtos',
    tipo: 'produto',
    registro,
    extrair: dadosProduto,
    atualizar: carregarProdutos,
  });
}

function editarCliente(registro) {
  abrirEditor({
    recurso: 'clientes',
    tipo: 'cliente',
    registro,
    extrair: valores,
    atualizar: carregarClientes,
  });
}

export function carregarProdutos() {
  return carregar(
    $('#lista-produtos'),
    () => api('produtos', { filtros: valores(filtrosProdutos) }),
    (produtos) =>
      tabela(
        'Produtos',
        [
          'Código',
          'Nome',
          'Descrição',
          'Categoria',
          'Preço',
          'Estoque',
          'Ações',
        ],
        produtos.map((produto) => {
          const acoes = no('div', '', 'acoes');
          acoes.append(
            botao('Editar', () => editarProduto(produto)),
            excluir('produtos', 'produto', produto, carregarProdutos),
          );
          return [
            produto.codigo,
            produto.nome,
            produto.descricao,
            produto.categoria,
            reais(produto.precoCentavos),
            quantidade(produto.quantidadeEmEstoque),
            acoes,
          ];
        }),
        'Nenhum produto encontrado.',
      ),
  );
}

export function carregarClientes() {
  return carregar(
    $('#lista-clientes'),
    () => api('clientes', { filtros: valores(filtrosClientes) }),
    (clientes) =>
      tabela(
        'Clientes',
        ['Nome', 'Telefone', 'E-mail', 'Endereço', 'Ações'],
        clientes.map((cliente) => {
          const acoes = no('div', '', 'acoes');
          acoes.append(
            botao('Editar', () => editarCliente(cliente)),
            botao('Histórico', () => mostrarHistoricoCliente(cliente)),
            excluir('clientes', 'cliente', cliente, carregarClientes),
          );
          return [
            cliente.nome,
            cliente.telefone,
            cliente.email,
            cliente.endereco,
            acoes,
          ];
        }),
        'Nenhum cliente encontrado.',
      ),
  );
}

export function carregarEstoque() {
  return carregar(
    $('#lista-estoque'),
    () => api('produtos', { filtros: valores(filtrosEstoque) }),
    (produtos) =>
      tabela(
        'Controle de estoque',
        ['Código', 'Produto', 'Categoria', 'Quantidade', 'Situação'],
        produtos.map((produto) => [
          produto.codigo,
          produto.nome,
          produto.categoria,
          quantidade(produto.quantidadeEmEstoque),
          rotuloEstoque(produto.quantidadeEmEstoque),
        ]),
        'Nenhum produto encontrado.',
      ),
  );
}

$('#novo-produto').addEventListener('click', () => editarProduto());
$('#novo-cliente').addEventListener('click', () => editarCliente());
aplicarFiltros(filtrosProdutos, carregarProdutos);
aplicarFiltros(filtrosClientes, carregarClientes);
aplicarFiltros(filtrosEstoque, carregarEstoque);
editor.addEventListener('cancel', (evento) => {
  if ($('button[type=submit]', formularioEditor).disabled)
    evento.preventDefault();
});
for (const controle of document.querySelectorAll(
  '#editor .fechar, #detalhes .fechar',
)) {
  controle.addEventListener('click', () => controle.closest('dialog').close());
}
