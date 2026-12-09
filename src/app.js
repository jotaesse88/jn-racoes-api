const express = require('express');
const criarRotasApi = require('./interfaces/routes/api');
const {
  rotaInexistente,
  tratarErros,
} = require('./interfaces/middlewares/tratarErros');

const app = express();

app.use(express.json());

app.get('/health', (_request, response) => {
  response.status(200).json({ status: 'ok' });
});

let rotasApi;
app.use('/api', (req, res, next) => {
  // A verificação de saúde não precisa carregar o banco.
  rotasApi ??= criarRotasApi(require('./comporControllers')());
  return rotasApi(req, res, next);
});
app.use(rotaInexistente);
app.use(tratarErros);

module.exports = app;
