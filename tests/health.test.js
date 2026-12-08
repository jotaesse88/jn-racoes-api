const request = require('supertest');
const app = require('../src/app');

test('GET /health retorna o estado da API', async () => {
  const response = await request(app)
    .get('/health')
    .expect('Content-Type', /application\/json/)
    .expect(200);

  expect(response.body).toEqual({ status: 'ok' });
});
