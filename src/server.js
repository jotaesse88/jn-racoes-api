const app = require('./app');

const port = process.env.PORT || 3000;

const server = app.listen(port);

server.once('listening', () => {
  console.log(`JN Rações API ouvindo na porta ${server.address().port}.`);
});

module.exports = server;
