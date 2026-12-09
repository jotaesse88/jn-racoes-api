const { Router } = require('express');

const rotas = Router();

rotas.get('/health', (_request, response) => {
  response.status(200).json({ status: 'ok' });
});

module.exports = rotas;
