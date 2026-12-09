import {
  carregarClientes,
  carregarEstoque,
  carregarProdutos,
} from './cadastros.js';
import { carregarDashboard } from './dashboard.js';
import { carregarHistorico } from './historico.js';
import { carregarNovaVenda } from './nova-venda.js';
import { $, aviso } from './ui.js';

const telas = new Map([
  ['visao-geral', carregarDashboard],
  ['produtos', carregarProdutos],
  ['clientes', carregarClientes],
  ['nova-venda', carregarNovaVenda],
  ['historico', carregarHistorico],
  ['estoque', carregarEstoque],
]);
const menu = $('#menu');
const alternar = $('#alternar-menu');
let paginaAtual;

function menuAberto(aberto) {
  menu.classList.toggle('aberto', aberto);
  alternar.setAttribute('aria-expanded', String(aberto));
  alternar.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
}

function navegar() {
  const destino = location.hash.slice(1);
  if (destino === 'conteudo' && paginaAtual) return;
  const pagina = telas.has(destino) ? destino : 'visao-geral';
  for (const chave of telas.keys())
    document.getElementById(chave).hidden = chave !== pagina;
  for (const link of menu.querySelectorAll('a[href^="#"]')) {
    if (link.hash === `#${pagina}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const titulo = `#${pagina} h1`;
  document.title = `${$(titulo).textContent} | JN Rações`;
  if (paginaAtual && paginaAtual !== pagina) {
    aviso('');
    $(titulo).focus();
    window.scrollTo(0, 0);
  }
  paginaAtual = pagina;
  menuAberto(false);
  telas.get(pagina)();
}

alternar.addEventListener('click', () =>
  menuAberto(alternar.getAttribute('aria-expanded') === 'false'),
);
menu.addEventListener('click', (evento) => {
  if (evento.target.closest('a')) menuAberto(false);
});
window.addEventListener('hashchange', navegar);
navegar();
