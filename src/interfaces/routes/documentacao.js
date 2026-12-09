const { Router } = require('express');
const swaggerUi = require('swagger-ui-express');
const swagger = require('../../../swagger.json');

const rotas = Router();
const opcoes = {
  customSiteTitle: 'JN Rações API | Documentação',
  swaggerOptions: { url: './swagger.json', validatorUrl: null },
};
const html = swaggerUi
  .generateHTML(undefined, opcoes)
  .replace('lang="en"', 'lang="pt-BR"');

rotas.get('/swagger.json', (_req, res) => res.json(swagger));
rotas.use(swaggerUi.serveFiles(undefined, opcoes));
rotas.get('/', (_req, res) => res.send(html));

module.exports = rotas;
