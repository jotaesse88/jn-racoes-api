const request = require('supertest');

test('o servidor inicia na porta configurada e atende GET /health', async () => {
  const port = process.env.PORT;
  process.env.PORT = '0';

  try {
    const server = require('../src/server');

    try {
      await request(server).get('/health').expect(200);
    } finally {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  } finally {
    if (port === undefined) {
      delete process.env.PORT;
    } else {
      process.env.PORT = port;
    }
  }
});
