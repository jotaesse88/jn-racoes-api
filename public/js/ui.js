export const $ = (seletor, raiz = document) => raiz.querySelector(seletor);

export function no(tag, texto = '', classe) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  elemento.textContent = texto;
  return elemento;
}

export function icone(nome) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#i-${nome}`);
  svg.append(use);
  return svg;
}

export function botao(texto, acao, classe = 'discreto') {
  const controle = no('button', texto, `botao ${classe}`);
  controle.type = 'button';
  controle.addEventListener('click', acao);
  return controle;
}

export function etiqueta(texto, classe = '') {
  return no('span', texto, `etiqueta ${classe}`);
}

export function aviso(texto, erro = false, link) {
  const alvo = $('#notificacao');
  alvo.textContent = texto;
  if (link) {
    const ancora = no('a', link.texto);
    ancora.href = link.href;
    alvo.append(' ', ancora);
  }
  alvo.classList.toggle('erro', erro);
  alvo.hidden = !texto;
}

export function mensagem(texto, erro = false) {
  const estado = no('p', texto, erro ? 'mensagem erro' : 'mensagem');
  estado.setAttribute('role', erro ? 'alert' : 'status');
  return estado;
}

export function tabela(titulo, colunas, linhas, vazio) {
  if (!linhas.length) return mensagem(vazio);
  const area = no('div', '', 'tabela-area');
  const tab = no('table', '', 'tabela');
  tab.setAttribute('aria-label', titulo);
  const cabecalho = tab.createTHead().insertRow();
  for (const coluna of colunas) {
    const th = no('th', coluna);
    th.scope = 'col';
    cabecalho.append(th);
  }
  const corpo = tab.createTBody();
  for (const valores of linhas) {
    const linha = corpo.insertRow();
    for (const [i, valor] of valores.entries()) {
      const celula = linha.insertCell();
      celula.dataset.coluna = colunas[i];
      celula.append(valor);
    }
  }
  area.append(tab);
  return area;
}

const carregamentos = new WeakMap();

export async function carregar(alvo, executar, renderizar) {
  const atual = Symbol();
  carregamentos.set(alvo, atual);
  alvo.setAttribute('aria-busy', 'true');
  alvo.replaceChildren(mensagem('Carregando…'));
  try {
    const dados = await executar();
    if (carregamentos.get(alvo) === atual)
      alvo.replaceChildren(renderizar(dados));
  } catch (erro) {
    if (carregamentos.get(alvo) === atual)
      alvo.replaceChildren(mensagem(erro.message, true));
  } finally {
    if (carregamentos.get(alvo) === atual) alvo.removeAttribute('aria-busy');
  }
}

export function valores(formulario) {
  return Object.fromEntries(
    [...new FormData(formulario)].map(([nome, valor]) => [nome, valor.trim()]),
  );
}

export function aplicarFiltros(formulario, carregarLista) {
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    carregarLista();
  });
  formulario.addEventListener('reset', () => setTimeout(carregarLista, 0));
}

export function opcoes(select, dados, textoPadrao, rotulo) {
  const selecionado = select.value;
  select.replaceChildren(
    new Option(textoPadrao, ''),
    ...dados.map((item) => new Option(rotulo(item), item.id)),
  );
  if (dados.some(({ id }) => id === selecionado)) select.value = selecionado;
}

export async function ocupado(controle, executar) {
  if (controle.disabled) return;
  controle.disabled = true;
  controle.setAttribute('aria-busy', 'true');
  try {
    return await executar();
  } finally {
    controle.disabled = false;
    controle.removeAttribute('aria-busy');
  }
}

export function confirmar(titulo, texto) {
  const dialogo = $('#confirmacao');
  $('#confirmacao-titulo').textContent = titulo;
  $('#confirmacao-texto').textContent = texto;
  dialogo.returnValue = '';
  dialogo.showModal();
  return new Promise((resolve) => {
    dialogo.addEventListener(
      'close',
      () => resolve(dialogo.returnValue === 'confirmar'),
      { once: true },
    );
  });
}
