const express = require('express');
const { join } = require('node:path');
const criarRotasApi = require('./interfaces/routes/api');
const rotasSistema = require('./interfaces/routes/sistema');
const rotasDocumentacao = require('./interfaces/routes/documentacao');
const {
  rotaInexistente,
  tratarErros,
} = require('./interfaces/middlewares/tratarErros');

const app = express();

app.use(express.json());

app.use(rotasSistema);
app.use('/api-docs', rotasDocumentacao);

let rotasApi;
app.use('/api', (req, res, next) => {
  // A verificação de saúde não precisa carregar o banco.
  rotasApi ??= criarRotasApi(require('./comporControllers')());
  return rotasApi(req, res, next);
});
app.use(express.static(join(__dirname, '../public')));
app.use(rotaInexistente);
app.use(tratarErros);

module.exports = app;
