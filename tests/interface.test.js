const request = require('supertest');
const app = require('../src/app');

test('serve o painel administrativo local em português e preserva a documentação da API', async () => {
  const { text } = await request(app)
    .get('/')
    .expect('Content-Type', /text\/html/)
    .expect(200);
  expect(text).toContain('lang="pt-BR"');
  expect(text).toContain('JN Rações');
  expect(text).toContain('Protótipo acadêmico sem autenticação');
  expect(text).toContain('./api-docs/');
  await request(app).get('/api-docs/').expect(200);
});

test.each([
  ['/css/painel.css', /text\/css/],
  ['/js/app.js', /javascript/],
  ['/js/api.js', /javascript/],
  ['/js/cadastros.js', /javascript/],
  ['/js/dashboard.js', /javascript/],
  ['/js/formatos.js', /javascript/],
  ['/js/historico.js', /javascript/],
  ['/js/nova-venda.js', /javascript/],
  ['/js/ui.js', /javascript/],
])('serve o arquivo estático %s', async (caminho, tipo) => {
  await request(app).get(caminho).expect('Content-Type', tipo).expect(200);
});

test('um caminho inexistente continua retornando o erro JSON da API', async () => {
  const { body } = await request(app).get('/js/inexistente.js').expect(404);
  expect(body.codigo).toBe('ROTA_NAO_ENCONTRADA');
});
