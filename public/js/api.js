export async function api(rota, { metodo = 'GET', filtros = {}, dados } = {}) {
  const url = new URL(`./api/${rota}`, document.baseURI);
  for (const [chave, valor] of Object.entries(filtros)) {
    if (valor !== '') url.searchParams.set(chave, valor);
  }

  let resposta;
  try {
    resposta = await fetch(url, {
      method: metodo,
      ...(dados !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dados),
      }),
    });
  } catch {
    throw new Error(
      'Não foi possível conectar à API. Verifique se o servidor local está aberto.',
    );
  }

  if (resposta.status === 204) return;
  const corpo = await resposta.json().catch(() => null);
  if (!resposta.ok || corpo === null) {
    throw new Error(
      typeof corpo?.mensagem === 'string'
        ? corpo.mensagem
        : 'Não foi possível concluir a operação. Tente novamente.',
    );
  }
  return corpo;
}

export const caminho = (recurso, id) => `${recurso}/${encodeURIComponent(id)}`;
